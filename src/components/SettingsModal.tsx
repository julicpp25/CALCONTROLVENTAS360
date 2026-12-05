import React, { useState } from 'react';
import {
  Settings,
  Save,
  Download,
  Upload,
  RefreshCw,
  Store,
  ShieldCheck,
  UserCheck,
  Phone,
  DollarSign
} from 'lucide-react';
import { sounds } from '../utils/audioAndVoice';
import {
  AppSettings,
  SettingsDao,
  SaleDao,
  OrderDao,
  FiadoDao,
  CashClosingDao,
  seedInitialDataIfNeeded,
  dbInstance
} from '../db/roomDatabase';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSaveSettings: (newSettings: AppSettings) => void;
  onRefreshData: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
  onRefreshData
}) => {
  const [formData, setFormData] = useState<AppSettings>({ ...settings });
  const [statusMsg, setStatusMsg] = useState<string>('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sounds.playTap();
    onSaveSettings(formData);
    setStatusMsg('Configuración guardada correctamente.');
    setTimeout(() => {
      setStatusMsg('');
      onClose();
    }, 800);
  };

  const handleExportBackup = async () => {
    sounds.playTap();
    const backup = {
      version: 1,
      exportedAt: new Date().toISOString(),
      sales: await SaleDao.getAll(),
      orders: await OrderDao.getAll(),
      fiados: await FiadoDao.getAll(),
      closings: await CashClosingDao.getAll(),
      settings: formData
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `VerdulApp_Backup_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Copia de respaldo descargada');
  };

  const handleResetDemo = async () => {
    if (!confirm('¿Desea restaurar los datos de ejemplo iniciales?')) return;
    sounds.playTap();
    await dbInstance.clearStore('sales');
    await dbInstance.clearStore('orders');
    await dbInstance.clearStore('fiados');
    await dbInstance.clearStore('cash_closings');
    await seedInitialDataIfNeeded();
    setStatusMsg('Datos de demostración restablecidos.');
    onRefreshData();
    setTimeout(() => {
      setStatusMsg('');
      onClose();
    }, 900);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Ajustes de VerdulApp
              </h2>
              <p className="text-xs text-slate-500">
                Parámetros de la tienda y seguridad PIN
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              sounds.playTap();
              onClose();
            }}
            className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-semibold p-1.5"
          >
            Cerrar
          </button>
        </div>

        {statusMsg && (
          <div className="mb-4 p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            {statusMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Nombre de la Verdulería / Negocio
            </label>
            <input
              type="text"
              value={formData.storeName}
              onChange={(e) => setFormData({ ...formData, storeName: e.target.value })}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Símbolo de Moneda
              </label>
              <select
                value={formData.currencySymbol}
                onChange={(e) => setFormData({ ...formData, currencySymbol: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="₡">₡ (Colones)</option>
                <option value="$">$ (Pesos / Dólares)</option>
                <option value="Q">Q (Quetzales)</option>
                <option value="S/">S/ (Soles)</option>
                <option value="Bs">Bs (Bolívares / Bolivianos)</option>
                <option value="€">€ (Euros)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                WhatsApp del Dueño (Cierre)
              </label>
              <input
                type="text"
                value={formData.ownerWhatsApp}
                onChange={(e) => setFormData({ ...formData, ownerWhatsApp: e.target.value })}
                placeholder="50688887777"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="text-xs font-bold text-amber-700 dark:text-amber-400 block mb-1 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> PIN Administrador
              </label>
              <input
                type="text"
                maxLength={4}
                value={formData.adminPin}
                onChange={(e) => setFormData({ ...formData, adminPin: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-slate-100 font-mono-numbers focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-emerald-700 dark:text-emerald-400 block mb-1 flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5" /> PIN Vendedor
              </label>
              <input
                type="text"
                maxLength={4}
                value={formData.vendedorPin}
                onChange={(e) => setFormData({ ...formData, vendedorPin: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-slate-100 font-mono-numbers focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Datos para Sinpe Móvil / Transferencias
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={formData.sinpeNumber}
                onChange={(e) => setFormData({ ...formData, sinpeNumber: e.target.value })}
                placeholder="Teléfono Sinpe: 8888-7777"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                value={formData.sinpeOwner}
                onChange={(e) => setFormData({ ...formData, sinpeOwner: e.target.value })}
                placeholder="Titular de la cuenta"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Backup / Demo actions */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="flex-1 py-2 px-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Respaldar BD Room
            </button>
            <button
              type="button"
              onClick={handleResetDemo}
              className="flex-1 py-2 px-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Restablecer Demo
            </button>
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-700/20 flex items-center justify-center gap-2 transition-all"
          >
            <Save className="w-4 h-4" />
            Guardar Configuración
          </button>
        </form>
      </div>
    </div>
  );
};
