import React, { useState, useEffect } from 'react';
import {
  Mic,
  MessageSquare,
  Layers,
  Receipt,
  FileSpreadsheet,
  Lock,
  Code,
  Settings as SettingsIcon,
  Wifi,
  Battery,
  Sparkles,
  Store,
  ShieldCheck,
  UserCheck
} from 'lucide-react';
import { sounds } from './utils/audioAndVoice';
import {
  AppSettings,
  DEFAULT_SETTINGS,
  SettingsDao,
  seedInitialDataIfNeeded
} from './db/roomDatabase';
import { PinLockScreen } from './components/PinLockScreen';
import { VoiceFastSalesScreen } from './components/VoiceFastSalesScreen';
import { WhatsAppOrdersScreen } from './components/WhatsAppOrdersScreen';
import { FiadosScreen } from './components/FiadosScreen';
import { SalesHistoryScreen } from './components/SalesHistoryScreen';
import { DailyCashClosingScreen } from './components/DailyCashClosingScreen';
import { KotlinCodeViewerModal } from './components/KotlinCodeViewerModal';
import { SettingsModal } from './components/SettingsModal';

type NavTab = 'VOZ' | 'PEDIDOS' | 'FIADOS' | 'HISTORIAL' | 'CIERRE';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [userRole, setUserRole] = useState<'ADMIN' | 'VENDEDOR' | null>(null);
  const [userName, setUserName] = useState<string>('');
  const [currentTab, setCurrentTab] = useState<NavTab>('VOZ');
  const [showKotlinModal, setShowKotlinModal] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [currentTimeStr, setCurrentTimeStr] = useState<string>('12:00');
  const [dataRevision, setDataRevision] = useState<number>(0);

  // Initialize DB and settings
  useEffect(() => {
    async function setup() {
      await seedInitialDataIfNeeded();
      const savedSettings = await SettingsDao.getSettings();
      setSettings(savedSettings);
    }
    setup();

    // Clock updater for Android status bar
    const updateTime = () => {
      const now = new Date();
      setCurrentTimeStr(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 30000);
    return () => clearInterval(interval);
  }, []);

  const handlePinSuccess = (role: 'ADMIN' | 'VENDEDOR', name: string) => {
    setUserRole(role);
    setUserName(name);
  };

  const handleLockScreen = () => {
    sounds.playTap();
    setUserRole(null);
    setUserName('');
  };

  const handleTabChange = (tab: NavTab) => {
    sounds.playTap();
    setCurrentTab(tab);
  };

  const handleSaveSettings = async (newSettings: AppSettings) => {
    await SettingsDao.saveSettings(newSettings);
    setSettings(newSettings);
  };

  const triggerRefreshData = () => {
    setDataRevision((r) => r + 1);
  };

  // If not authenticated, show Android PIN lock screen
  if (!userRole) {
    return <PinLockScreen settings={settings} onSuccess={handlePinSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-between antialiased selection:bg-emerald-500 selection:text-white">
      {/* Android Device Outer Wrapper */}
      <div className="w-full max-w-xl mx-auto bg-slate-100 dark:bg-slate-950 flex-1 flex flex-col min-h-screen shadow-2xl relative">
        {/* Android Native Status Bar */}
        <div className="bg-emerald-900 text-emerald-100 text-[11px] font-semibold px-5 pt-2 pb-1.5 flex items-center justify-between select-none">
          <span className="font-mono tracking-tight">{currentTimeStr}</span>
          <div className="flex items-center gap-2">
            <span className="text-[10px] bg-emerald-800/80 px-1.5 py-0.5 rounded text-emerald-200">
              Room DB Offline
            </span>
            <Wifi className="w-3.5 h-3.5" />
            <Battery className="w-4 h-4" />
          </div>
        </div>

        {/* Material 3 Top App Bar */}
        <header className="bg-emerald-800 text-white px-4 py-3 shadow-md flex items-center justify-between gap-3 select-none sticky top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-700/80 border border-emerald-600 flex items-center justify-center text-emerald-200 shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-bold truncate leading-tight">
                {settings.storeName}
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-200/90 font-medium">
                {userRole === 'ADMIN' ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  <UserCheck className="w-3.5 h-3.5 text-emerald-300" />
                )}
                <span className="truncate">{userName}</span>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* View native Kotlin Jetpack Compose code */}
            <button
              onClick={() => {
                sounds.playTap();
                setShowKotlinModal(true);
              }}
              className="p-2 rounded-xl bg-emerald-700/80 hover:bg-emerald-600 text-emerald-100 transition-colors flex items-center gap-1 text-xs font-semibold"
              title="Ver código nativo Android Kotlin Jetpack Compose"
            >
              <Code className="w-4 h-4" />
              <span className="hidden sm:inline">Kotlin .kt</span>
            </button>

            {/* Settings modal (Admin only or all) */}
            <button
              onClick={() => {
                sounds.playTap();
                setShowSettingsModal(true);
              }}
              className="p-2 rounded-xl bg-emerald-700/80 hover:bg-emerald-600 text-emerald-100 transition-colors"
              title="Ajustes de tienda y PIN"
            >
              <SettingsIcon className="w-4 h-4" />
            </button>

            {/* Lock / Exit button */}
            <button
              onClick={handleLockScreen}
              className="p-2 rounded-xl bg-emerald-900/60 hover:bg-emerald-900 text-emerald-200 transition-colors"
              title="Bloquear terminal (PIN)"
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Screen Content Viewport */}
        <main className="flex-1 p-3 sm:p-4 overflow-y-auto">
          {currentTab === 'VOZ' && (
            <VoiceFastSalesScreen
              key={dataRevision}
              settings={settings}
              cashierRole={userRole}
              cashierName={userName}
              onSaleSaved={triggerRefreshData}
              onSwitchToFiados={() => setCurrentTab('FIADOS')}
            />
          )}

          {currentTab === 'PEDIDOS' && (
            <WhatsAppOrdersScreen
              key={dataRevision}
              settings={settings}
              cashierRole={userRole}
              cashierName={userName}
              onRefreshData={triggerRefreshData}
            />
          )}

          {currentTab === 'FIADOS' && (
            <FiadosScreen
              key={dataRevision}
              settings={settings}
              cashierRole={userRole}
              cashierName={userName}
              onRefreshData={triggerRefreshData}
            />
          )}

          {currentTab === 'HISTORIAL' && (
            <SalesHistoryScreen
              key={dataRevision}
              settings={settings}
              cashierRole={userRole}
              onRefreshData={triggerRefreshData}
            />
          )}

          {currentTab === 'CIERRE' && (
            <DailyCashClosingScreen
              key={dataRevision}
              settings={settings}
              cashierRole={userRole}
              cashierName={userName}
              onRefreshData={triggerRefreshData}
            />
          )}
        </main>

        {/* Android Material 3 Bottom Navigation Bar */}
        <nav className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center h-16 px-1 shadow-lg sticky bottom-0 z-30 select-none">
          {/* Tab 1: Voz */}
          <button
            onClick={() => handleTabChange('VOZ')}
            className={`flex flex-col items-center justify-center h-full py-1 rounded-xl transition-all ${
              currentTab === 'VOZ'
                ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 font-medium'
            }`}
          >
            <div
              className={`p-1 rounded-full transition-all ${
                currentTab === 'VOZ' ? 'bg-emerald-100 dark:bg-emerald-950/80 scale-110' : ''
              }`}
            >
              <Mic className="w-5 h-5" />
            </div>
            <span className="text-[10px] mt-0.5 tracking-tight">Voz</span>
          </button>

          {/* Tab 2: Pedidos WhatsApp */}
          <button
            onClick={() => handleTabChange('PEDIDOS')}
            className={`flex flex-col items-center justify-center h-full py-1 rounded-xl transition-all ${
              currentTab === 'PEDIDOS'
                ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 font-medium'
            }`}
          >
            <div
              className={`p-1 rounded-full transition-all ${
                currentTab === 'PEDIDOS' ? 'bg-emerald-100 dark:bg-emerald-950/80 scale-110' : ''
              }`}
            >
              <MessageSquare className="w-5 h-5" />
            </div>
            <span className="text-[10px] mt-0.5 tracking-tight">Pedidos</span>
          </button>

          {/* Tab 3: Fiados */}
          <button
            onClick={() => handleTabChange('FIADOS')}
            className={`flex flex-col items-center justify-center h-full py-1 rounded-xl transition-all ${
              currentTab === 'FIADOS'
                ? 'text-amber-600 dark:text-amber-400 font-bold'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 font-medium'
            }`}
          >
            <div
              className={`p-1 rounded-full transition-all ${
                currentTab === 'FIADOS' ? 'bg-amber-100 dark:bg-amber-950/80 scale-110' : ''
              }`}
            >
              <Layers className="w-5 h-5" />
            </div>
            <span className="text-[10px] mt-0.5 tracking-tight">Fiados</span>
          </button>

          {/* Tab 4: Historial */}
          <button
            onClick={() => handleTabChange('HISTORIAL')}
            className={`flex flex-col items-center justify-center h-full py-1 rounded-xl transition-all ${
              currentTab === 'HISTORIAL'
                ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 font-medium'
            }`}
          >
            <div
              className={`p-1 rounded-full transition-all ${
                currentTab === 'HISTORIAL' ? 'bg-emerald-100 dark:bg-emerald-950/80 scale-110' : ''
              }`}
            >
              <Receipt className="w-5 h-5" />
            </div>
            <span className="text-[10px] mt-0.5 tracking-tight">Historial</span>
          </button>

          {/* Tab 5: Cierre de Caja */}
          <button
            onClick={() => handleTabChange('CIERRE')}
            className={`flex flex-col items-center justify-center h-full py-1 rounded-xl transition-all ${
              currentTab === 'CIERRE'
                ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 font-medium'
            }`}
          >
            <div
              className={`p-1 rounded-full transition-all ${
                currentTab === 'CIERRE' ? 'bg-emerald-100 dark:bg-emerald-950/80 scale-110' : ''
              }`}
            >
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <span className="text-[10px] mt-0.5 tracking-tight">Cierre</span>
          </button>
        </nav>
      </div>

      {/* Kotlin Code Viewer Modal */}
      <KotlinCodeViewerModal
        isOpen={showKotlinModal}
        onClose={() => setShowKotlinModal(false)}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        settings={settings}
        onSaveSettings={handleSaveSettings}
        onRefreshData={triggerRefreshData}
      />
    </div>
  );
}
