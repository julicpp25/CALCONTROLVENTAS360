/**
 * Room Database Offline Layer for VerdulApp
 * Mimics Android Room Architecture (Entities, DAOs, Database Singleton)
 * Backed by browser IndexedDB for 100% offline persistence.
 */

export interface SaleItemEntity {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  unit?: string;
}

export interface SaleEntity {
  id: string;
  createdAt: string; // ISO String
  dateStr: string;   // YYYY-MM-DD
  items: SaleItemEntity[];
  total: number;
  paymentMethod: 'EFECTIVO' | 'SINPE' | 'TARJETA' | 'FIADO';
  cashierRole: 'ADMIN' | 'VENDEDOR';
  cashierName: string;
  customerName?: string;
  customerPhone?: string;
  source: 'VOZ' | 'PEDIDO_WHATSAPP' | 'MANUAL';
  notes?: string;
}

export interface OrderChecklistItem {
  id: string;
  name: string;
  quantityText: string;
  isPacked: boolean;
  unitPrice: number;
  subtotal: number;
}

export interface OrderEntity {
  id: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  rawWhatsAppText: string;
  items: OrderChecklistItem[];
  status: 'RECIBIDO' | 'EN_ALISTADO' | 'LISTO' | 'ENTREGADO';
  paymentStatus: 'PAGADO' | 'FIADO_FIN_DE_SEMANA';
  paymentMethod?: 'EFECTIVO' | 'SINPE' | 'TARJETA' | 'FIADO';
  totalAmount: number;
  deliveryNotes?: string;
  dueDateLabel?: string; // e.g. "Fin de semana (Sábado)"
}

export interface FiadoPaymentRecord {
  id: string;
  date: string;
  amount: number;
  receivedBy: string;
  paymentMethod: 'EFECTIVO' | 'SINPE' | 'TARJETA';
}

export interface FiadoEntity {
  id: string;
  customerName: string;
  customerPhone: string;
  originalSaleId?: string;
  originalOrderId?: string;
  createdAt: string;
  dueDate: string; // "Fin de semana" or date
  originalAmount: number;
  remainingAmount: number;
  status: 'PENDIENTE' | 'PARCIAL' | 'PAGADO';
  notes?: string;
  payments: FiadoPaymentRecord[];
}

export interface CashClosingEntity {
  id: string;
  dateStr: string;
  closedAt: string;
  closedBy: string;
  initialCashFund: number;
  totalCashSales: number;
  totalSinpeSales: number;
  totalCardSales: number;
  totalFiadoSales: number;
  totalFiadoCollectedCash: number;
  totalExpectedCash: number;
  actualCashInDrawer: number;
  difference: number;
  salesCount: number;
  notes?: string;
}

export interface AppSettings {
  storeName: string;
  currencySymbol: string;
  adminPin: string;
  vendedorPin: string;
  ownerWhatsApp: string;
  sinpeNumber: string;
  sinpeOwner: string;
}

const DB_NAME = 'VerdulApp_RoomDB';
const DB_VERSION = 1;

class RoomDatabase {
  private dbPromise: Promise<IDBDatabase> | null = null;

  constructor() {
    this.init();
  }

  private init(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        reject(new Error('IndexedDB not supported in this environment'));
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Sales table
        if (!db.objectStoreNames.contains('sales')) {
          const salesStore = db.createObjectStore('sales', { keyPath: 'id' });
          salesStore.createIndex('dateStr', 'dateStr', { unique: false });
          salesStore.createIndex('createdAt', 'createdAt', { unique: false });
        }

        // WhatsApp Orders table
        if (!db.objectStoreNames.contains('orders')) {
          const ordersStore = db.createObjectStore('orders', { keyPath: 'id' });
          ordersStore.createIndex('createdAt', 'createdAt', { unique: false });
          ordersStore.createIndex('status', 'status', { unique: false });
        }

        // Fiados table
        if (!db.objectStoreNames.contains('fiados')) {
          const fiadosStore = db.createObjectStore('fiados', { keyPath: 'id' });
          fiadosStore.createIndex('status', 'status', { unique: false });
          fiadosStore.createIndex('customerName', 'customerName', { unique: false });
        }

        // Cash closings table
        if (!db.objectStoreNames.contains('cash_closings')) {
          const closingsStore = db.createObjectStore('cash_closings', { keyPath: 'id' });
          closingsStore.createIndex('dateStr', 'dateStr', { unique: false });
        }

        // Settings table
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });

    return this.dbPromise;
  }

  private async getStore(storeName: string, mode: IDBTransactionMode): Promise<IDBObjectStore> {
    const db = await this.init();
    const transaction = db.transaction(storeName, mode);
    return transaction.objectStore(storeName);
  }

  // Generic helpers
  async getAll<T>(storeName: string): Promise<T[]> {
    const store = await this.getStore(storeName, 'readonly');
    return new Promise((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  async getById<T>(storeName: string, id: string): Promise<T | null> {
    const store = await this.getStore(storeName, 'readonly');
    return new Promise((resolve, reject) => {
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  async put<T>(storeName: string, item: T): Promise<void> {
    const store = await this.getStore(storeName, 'readwrite');
    return new Promise((resolve, reject) => {
      const request = store.put(item);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async delete(storeName: string, id: string): Promise<void> {
    const store = await this.getStore(storeName, 'readwrite');
    return new Promise((resolve, reject) => {
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async clearStore(storeName: string): Promise<void> {
    const store = await this.getStore(storeName, 'readwrite');
    return new Promise((resolve, reject) => {
      const request = store.clear();
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
}

export const dbInstance = new RoomDatabase();

// --- Room DAOs (Data Access Objects) ---

export const SaleDao = {
  async getAll(): Promise<SaleEntity[]> {
    const list = await dbInstance.getAll<SaleEntity>('sales');
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async getByDate(dateStr: string): Promise<SaleEntity[]> {
    const all = await this.getAll();
    return all.filter((s) => s.dateStr === dateStr);
  },

  async insert(sale: SaleEntity): Promise<void> {
    await dbInstance.put('sales', sale);
  },

  async delete(id: string): Promise<void> {
    await dbInstance.delete('sales', id);
  }
};

export const OrderDao = {
  async getAll(): Promise<OrderEntity[]> {
    const list = await dbInstance.getAll<OrderEntity>('orders');
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async insertOrUpdate(order: OrderEntity): Promise<void> {
    await dbInstance.put('orders', order);
  },

  async delete(id: string): Promise<void> {
    await dbInstance.delete('orders', id);
  }
};

export const FiadoDao = {
  async getAll(): Promise<FiadoEntity[]> {
    const list = await dbInstance.getAll<FiadoEntity>('fiados');
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async getPending(): Promise<FiadoEntity[]> {
    const all = await this.getAll();
    return all.filter((f) => f.status !== 'PAGADO');
  },

  async insertOrUpdate(fiado: FiadoEntity): Promise<void> {
    await dbInstance.put('fiados', fiado);
  },

  async addPayment(fiadoId: string, payment: FiadoPaymentRecord): Promise<FiadoEntity | null> {
    const fiado = await dbInstance.getById<FiadoEntity>('fiados', fiadoId);
    if (!fiado) return null;

    fiado.payments.push(payment);
    fiado.remainingAmount = Math.max(0, fiado.remainingAmount - payment.amount);
    if (fiado.remainingAmount <= 0) {
      fiado.status = 'PAGADO';
    } else {
      fiado.status = 'PARCIAL';
    }

    await dbInstance.put('fiados', fiado);
    return fiado;
  },

  async delete(id: string): Promise<void> {
    await dbInstance.delete('fiados', id);
  }
};

export const CashClosingDao = {
  async getAll(): Promise<CashClosingEntity[]> {
    const list = await dbInstance.getAll<CashClosingEntity>('cash_closings');
    return list.sort((a, b) => new Date(b.closedAt).getTime() - new Date(a.closedAt).getTime());
  },

  async getByDate(dateStr: string): Promise<CashClosingEntity | null> {
    const all = await this.getAll();
    return all.find((c) => c.dateStr === dateStr) || null;
  },

  async insert(closing: CashClosingEntity): Promise<void> {
    await dbInstance.put('cash_closings', closing);
  }
};

export const DEFAULT_SETTINGS: AppSettings = {
  storeName: 'Verdulería & Frutería El Buen Campo',
  currencySymbol: '₡',
  adminPin: '1234',
  vendedorPin: '1111',
  ownerWhatsApp: '50688887777',
  sinpeNumber: '8888-7777',
  sinpeOwner: 'Don Carlos Valverde'
};

export const SettingsDao = {
  async getSettings(): Promise<AppSettings> {
    const item = await dbInstance.getById<{ key: string; value: AppSettings }>('settings', 'app_config');
    if (item && item.value) {
      return { ...DEFAULT_SETTINGS, ...item.value };
    }
    return DEFAULT_SETTINGS;
  },

  async saveSettings(settings: AppSettings): Promise<void> {
    await dbInstance.put('settings', { key: 'app_config', value: settings });
  }
};

/**
 * Seeder to provide initial sample data so the app feels alive from minute one
 */
export async function seedInitialDataIfNeeded() {
  const existingSales = await SaleDao.getAll();
  if (existingSales.length > 0) return;

  const todayStr = new Date().toISOString().split('T')[0];
  const yesterdayStr = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  // Seed sample sales
  const sampleSales: SaleEntity[] = [
    {
      id: 'sale-001',
      createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
      dateStr: todayStr,
      total: 4250,
      paymentMethod: 'EFECTIVO',
      cashierRole: 'VENDEDOR',
      cashierName: 'Juan (Vendedor)',
      source: 'VOZ',
      items: [
        { id: 'item-1', description: 'Papa blanca (2 kg)', quantity: 2, unitPrice: 1200, subtotal: 2400, unit: 'kg' },
        { id: 'item-2', description: 'Tomate de primera', quantity: 1, unitPrice: 1100, subtotal: 1100, unit: 'kg' },
        { id: 'item-3', description: 'Culantro coyote', quantity: 1, unitPrice: 750, subtotal: 750, unit: 'rollo' }
      ]
    },
    {
      id: 'sale-002',
      createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      dateStr: todayStr,
      total: 3100,
      paymentMethod: 'SINPE',
      cashierRole: 'VENDEDOR',
      cashierName: 'Juan (Vendedor)',
      source: 'VOZ',
      items: [
        { id: 'item-4', description: 'Plátanos maduros (4 un)', quantity: 4, unitPrice: 250, subtotal: 1000, unit: 'un' },
        { id: 'item-5', description: 'Cebolla morada (1 kg)', quantity: 1, unitPrice: 1400, subtotal: 1400, unit: 'kg' },
        { id: 'item-6', description: 'Chile dulce grande', quantity: 2, unitPrice: 350, subtotal: 700, unit: 'un' }
      ]
    },
    {
      id: 'sale-003',
      createdAt: new Date(Date.now() - 3600000 * 1).toISOString(),
      dateStr: todayStr,
      total: 5800,
      paymentMethod: 'FIADO',
      cashierRole: 'ADMIN',
      cashierName: 'Doña Rosa (Admin)',
      customerName: 'Doña Marielos',
      customerPhone: '50689991122',
      source: 'MANUAL',
      notes: 'Fiado a fin de semana (Sábado)',
      items: [
        { id: 'item-7', description: 'Sandía entera mediana', quantity: 1, unitPrice: 3200, subtotal: 3200, unit: 'un' },
        { id: 'item-8', description: 'Aguacates Hass (3 un)', quantity: 3, unitPrice: 600, subtotal: 1800, unit: 'un' },
        { id: 'item-9', description: 'Limón mandarina bolsa', quantity: 1, unitPrice: 800, subtotal: 800, unit: 'bolsa' }
      ]
    }
  ];

  for (const s of sampleSales) {
    await SaleDao.insert(s);
  }

  // Seed pending fiados
  const sampleFiados: FiadoEntity[] = [
    {
      id: 'fiado-001',
      customerName: 'Doña Marielos',
      customerPhone: '50689991122',
      originalSaleId: 'sale-003',
      createdAt: new Date().toISOString(),
      dueDate: 'Fin de semana (Sábado)',
      originalAmount: 5800,
      remainingAmount: 5800,
      status: 'PENDIENTE',
      notes: 'Bolsa de frutas y verduras para el almuerzo',
      payments: []
    },
    {
      id: 'fiado-002',
      customerName: 'Don Gerardo (Taller)',
      customerPhone: '50687774433',
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      dueDate: 'Viernes 5:00 PM',
      originalAmount: 8400,
      remainingAmount: 3400,
      status: 'PARCIAL',
      notes: 'Abarrotes: arroz, café y plátanos',
      payments: [
        {
          id: 'pay-001',
          date: new Date(Date.now() - 86400000).toISOString(),
          amount: 5000,
          receivedBy: 'Juan (Vendedor)',
          paymentMethod: 'EFECTIVO'
        }
      ]
    }
  ];

  for (const f of sampleFiados) {
    await FiadoDao.insertOrUpdate(f);
  }

  // Seed sample WhatsApp order ready for checklist packing
  const sampleOrder: OrderEntity = {
    id: 'order-001',
    createdAt: new Date().toISOString(),
    customerName: 'Sra. Beatriz Vargas',
    customerPhone: '50688992233',
    rawWhatsAppText: `Hola buenas tardes! Me alista por favor este pedido para recoger a las 4:
- 2 kg de papa blanca
- 1 kg de cebolla amarilla
- 1 rollo de culantro
- 3 plátanos verdes
- 1 papaya mediana madura
- 1 bolsa de frijoles negros 900g
Me lo deja fiado para el sábado por favor. Muchas gracias!`,
    status: 'EN_ALISTADO',
    paymentStatus: 'FIADO_FIN_DE_SEMANA',
    paymentMethod: 'FIADO',
    totalAmount: 7650,
    deliveryNotes: 'Pasa a recoger a las 4 PM en carro rojo',
    dueDateLabel: 'Sábado fin de semana',
    items: [
      { id: 'oi-1', name: 'Papa blanca', quantityText: '2 kg', isPacked: true, unitPrice: 1200, subtotal: 2400 },
      { id: 'oi-2', name: 'Cebolla amarilla', quantityText: '1 kg', isPacked: true, unitPrice: 1300, subtotal: 1300 },
      { id: 'oi-3', name: 'Culantro coyote', quantityText: '1 rollo', isPacked: true, unitPrice: 650, subtotal: 650 },
      { id: 'oi-4', name: 'Plátanos verdes', quantityText: '3 unidades', isPacked: false, unitPrice: 300, subtotal: 900 },
      { id: 'oi-5', name: 'Papaya mediana madura', quantityText: '1 unidad', isPacked: false, unitPrice: 1100, subtotal: 1100 },
      { id: 'oi-6', name: 'Frijoles negros 900g', quantityText: '1 bolsa', isPacked: false, unitPrice: 1300, subtotal: 1300 }
    ]
  };

  await OrderDao.insertOrUpdate(sampleOrder);
}
