import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  Firestore,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { CloudSnapshot, ErpDataState, SyncStatus } from '../types/erp';

// Configuração exata do projeto Firebase Maves Studio 3D (NÃO ALTERAR)
const firebaseConfig = {
  apiKey: 'AIzaSyDfXpvYhHyU_jrnEbvDODShKm1M36EsufQ',
  authDomain: 'maves-studio-3d.firebaseapp.com',
  projectId: 'maves-studio-3d',
  storageBucket: 'maves-studio-3d.firebasestorage.app',
  messagingSenderId: '279816605087',
  appId: '1:279816605087:web:6a439245c60a3eed2301aa',
};

const COLLECTION_NAME = 'maves_erp';
const MAIN_DOC_ID = 'dados_gerais';
const MAX_SNAPSHOTS = 10;

let app: FirebaseApp | null = null;
let db: Firestore | null = null;

// TRAVA ANTI-SOBRESCRITA: nenhuma escrita é permitida antes da 1ª leitura da nuvem
let hasLoadedFromCloud = false;
let lastAutoSnapshotDateKey: string | null = null;

function initFirebase(): Firestore | null {
  if (db) return db;
  try {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      db = getFirestore(app);
    }
    return db;
  } catch (err) {
    console.warn('Firebase inicializado em modo offline/local:', err);
    return null;
  }
}

/**
 * Remove valores `undefined` recursivamente para evitar rejeição do Firestore,
 * preservando integralmente todos os demais campos originais.
 */
function sanitizeForFirestore<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        cleaned[key] = sanitizeForFirestore(val);
      }
    }
    return cleaned as T;
  }
  return value;
}

export function isCloudReadyForWrites(): boolean {
  return hasLoadedFromCloud;
}

export function subscribeToMainDocument(
  onData: (cloudData: Partial<ErpDataState> | null, exists: boolean) => void,
  onStatus: (status: SyncStatus) => void
): Unsubscribe {
  const firestore = initFirebase();
  if (!firestore) {
    onStatus('offline');
    return () => {};
  }

  onStatus('connecting');
  const mainDocRef = doc(firestore, COLLECTION_NAME, MAIN_DOC_ID);

  return onSnapshot(
    mainDocRef,
    { includeMetadataChanges: true },
    (snapshot) => {
      // Só liberamos a trava quando recebemos confirmação válida do Firestore
      // (ou cache persistente já sincronizado se offline após carga prévia).
      const isFromCacheOnly = snapshot.metadata.fromCache;

      if (snapshot.exists()) {
        hasLoadedFromCloud = true;
        const data = snapshot.data() as Partial<ErpDataState>;
        onData(data, true);
        onStatus(isFromCacheOnly && !navigator.onLine ? 'offline' : 'synced');
      } else {
        // NUNCA gravamos dados iniciais nem arrays vazios ao abrir o app!
        // Apenas liberamos a trava caso o servidor (não cache vazio) confirme inexistência.
        if (!isFromCacheOnly) {
          hasLoadedFromCloud = true;
        }
        onData(null, false);
        onStatus(isFromCacheOnly && !navigator.onLine ? 'offline' : 'synced');
      }
    },
    (error) => {
      console.error('Erro ao escutar Firestore:', error);
      onStatus('offline');
    }
  );
}

/**
 * Salva explicitamente alterações do usuário em `maves_erp/dados_gerais`
 * usando `{ merge: true }` e respeitando a trava anti-sobrescrita.
 */
export async function saveMainDocument(
  state: ErpDataState,
  onStatus?: (status: SyncStatus) => void
): Promise<boolean> {
  if (!hasLoadedFromCloud) {
    console.warn(
      '[TRAVA ANTI-SOBRESCRITA] Escrita no Firestore bloqueada até a 1ª leitura da nuvem concluir.'
    );
    return false;
  }

  const firestore = initFirebase();
  if (!firestore) {
    onStatus?.('offline');
    return false;
  }

  onStatus?.('saving');
  try {
    const mainDocRef = doc(firestore, COLLECTION_NAME, MAIN_DOC_ID);
    const payload: ErpDataState = sanitizeForFirestore({
      listaPedidos: state.listaPedidos,
      estoque: state.estoque,
      materiaisDiretos: state.materiaisDiretos,
      orcamentos: state.orcamentos,
      ordens: state.ordens,
      faturamento: state.faturamento,
      historicoFalhas: state.historicoFalhas,
      catalogoProdutos: state.catalogoProdutos,
      ...(state.impressoras ? { impressoras: state.impressoras } : {}),
      atualizadoEm: new Date().toISOString(),
    });

    await setDoc(mainDocRef, payload, { merge: true });
    onStatus?.(navigator.onLine ? 'synced' : 'offline');

    // Dispara snapshot diário automático em segundo plano (silencioso)
    void maybeCreateDailySnapshot(payload);
    return true;
  } catch (err) {
    console.error('Erro ao salvar no Firestore:', err);
    onStatus?.('offline');
    return false;
  }
}

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildSnapshotPayload(
  id: string,
  tipo: 'automatico' | 'manual',
  dados: ErpDataState
): CloudSnapshot {
  const now = new Date();
  return sanitizeForFirestore({
    id,
    criadoEm: now.toISOString(),
    dataBR: now.toLocaleString('pt-BR'),
    tipo,
    contagem: {
      pedidos: dados.listaPedidos.length,
      orcamentos: dados.orcamentos.length,
      ordens: dados.ordens.length,
      faturamento: dados.faturamento.length,
      estoque: dados.estoque.length,
      materiaisDiretos: dados.materiaisDiretos.length,
      modelos: dados.catalogoProdutos.length,
      falhas: dados.historicoFalhas.length,
    },
    dados,
  });
}

/**
 * Snapshot diário automático: na 1ª alteração salva no dia, grava `maves_erp/snapshot_YYYY-MM-DD`
 * e mantém apenas os últimos 10 snapshots.
 */
async function maybeCreateDailySnapshot(dados: ErpDataState): Promise<void> {
  if (!hasLoadedFromCloud) return;
  const firestore = initFirebase();
  if (!firestore) return;

  const todayKey = getTodayDateKey();
  if (lastAutoSnapshotDateKey === todayKey) return;

  const snapDocId = `snapshot_${todayKey}`;
  try {
    const snapRef = doc(firestore, COLLECTION_NAME, snapDocId);
    const existing = await getDoc(snapRef);
    if (existing.exists()) {
      lastAutoSnapshotDateKey = todayKey;
      return;
    }
    const payload = buildSnapshotPayload(snapDocId, 'automatico', dados);
    await setDoc(snapRef, payload);
    lastAutoSnapshotDateKey = todayKey;
    await pruneOldSnapshots();
  } catch (err) {
    console.warn('Falha silenciosa ao criar snapshot diário:', err);
  }
}

/**
 * Cria um ponto de restauração manual imediatamente na coleção `maves_erp`.
 */
export async function createManualSnapshot(dados: ErpDataState): Promise<CloudSnapshot | null> {
  if (!hasLoadedFromCloud) return null;
  const firestore = initFirebase();
  if (!firestore) return null;

  const now = new Date();
  const todayKey = getTodayDateKey();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const snapDocId = `snapshot_${todayKey}_${hh}-${mm}-${ss}`;

  const payload = buildSnapshotPayload(snapDocId, 'manual', dados);
  const snapRef = doc(firestore, COLLECTION_NAME, snapDocId);
  await setDoc(snapRef, payload);
  await pruneOldSnapshots();
  return payload;
}

/**
 * Lista todos os snapshots salvos na coleção `maves_erp` (mais recentes primeiro).
 */
export async function listCloudSnapshots(): Promise<CloudSnapshot[]> {
  const firestore = initFirebase();
  if (!firestore) return [];

  const colRef = collection(firestore, COLLECTION_NAME);
  const querySnap = await getDocs(colRef);
  const snapshots: CloudSnapshot[] = [];

  querySnap.forEach((docSnap) => {
    if (docSnap.id.startsWith('snapshot_')) {
      const raw = docSnap.data() as Partial<CloudSnapshot>;
      if (raw && raw.dados) {
        snapshots.push({
          id: docSnap.id,
          criadoEm: raw.criadoEm || '',
          dataBR: raw.dataBR || docSnap.id.replace('snapshot_', ''),
          tipo: raw.tipo === 'manual' ? 'manual' : 'automatico',
          contagem: raw.contagem || {
            pedidos: raw.dados.listaPedidos?.length || 0,
            orcamentos: raw.dados.orcamentos?.length || 0,
            ordens: raw.dados.ordens?.length || 0,
            faturamento: raw.dados.faturamento?.length || 0,
            estoque: raw.dados.estoque?.length || 0,
            materiaisDiretos: raw.dados.materiaisDiretos?.length || 0,
            modelos: raw.dados.catalogoProdutos?.length || 0,
            falhas: raw.dados.historicoFalhas?.length || 0,
          },
          dados: raw.dados,
        });
      }
    }
  });

  snapshots.sort((a, b) => (b.criadoEm || b.id).localeCompare(a.criadoEm || a.id));
  return snapshots;
}

/**
 * Mantém automaticamente apenas os últimos 10 snapshots.
 */
async function pruneOldSnapshots(): Promise<void> {
  const firestore = initFirebase();
  if (!firestore) return;

  try {
    const snapshots = await listCloudSnapshots();
    if (snapshots.length <= MAX_SNAPSHOTS) return;
    const toDelete = snapshots.slice(MAX_SNAPSHOTS);
    await Promise.all(
      toDelete.map((snap) => deleteDoc(doc(firestore, COLLECTION_NAME, snap.id)))
    );
  } catch (err) {
    console.warn('Erro ao limpar snapshots antigos:', err);
  }
}
