import React, { useState } from 'react';
import {
  Code,
  Copy,
  Check,
  Download,
  FileCode,
  Layers,
  Sparkles,
  Smartphone,
  GitBranch,
  Terminal,
  ExternalLink
} from 'lucide-react';
import { sounds } from '../utils/audioAndVoice';

interface KotlinCodeViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const KOTLIN_FILES = [
  {
    fileName: 'android-build.yml (GitHub Actions)',
    description: 'Flujo de trabajo CI/CD para compilar el APK nativo en GitHub Actions automáticamente al hacer push',
    code: `name: Compilar APK Android & Web en GitHub Actions

on:
  push:
    branches: [ main, master ]
  pull_request:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-android:
    name: Compilar APK Nativo Android (Kotlin & Jetpack Compose)
    runs-on: ubuntu-latest
    steps:
      - name: Clonar repositorio
        uses: actions/checkout@v4

      - name: Configurar JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'
          cache: 'gradle'

      - name: Otorgar permisos de ejecución a gradlew
        run: chmod +x ./gradlew

      - name: Configurar Gradle
        uses: gradle/actions/setup-gradle@v3

      - name: Compilar APK Debug con Gradle
        run: ./gradlew assembleDebug --stacktrace

      - name: Subir APK compilado como artefacto de GitHub Actions
        uses: actions/upload-artifact@v4
        with:
          name: VerdulApp-Android-Debug-APK
          path: app/build/outputs/apk/debug/*.apk
          retention-days: 14`
  },
  {
    fileName: 'MainActivity.kt',
    description: 'Actividad principal Android con PIN, Reconocimiento de Voz en Español, TTS y Room Database',
    code: `package com.verdulapp

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.*
import androidx.compose.runtime.*
import com.verdulapp.data.local.AppDatabase
import com.verdulapp.ui.theme.VerdulAppTheme
import java.util.Locale

class MainActivity : ComponentActivity(), TextToSpeech.OnInitListener {
    private var tts: TextToSpeech? = null
    private lateinit var database: AppDatabase

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        database = AppDatabase.getDatabase(this)
        tts = TextToSpeech(this, this)

        setContent {
            VerdulAppTheme {
                MainAppScreen(
                    database = database,
                    onSpeak = { text -> tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "TTS") }
                )
            }
        }
    }

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            tts?.language = Locale("es", "ES")
        }
    }
}`
  },
  {
    fileName: 'AppDatabase.kt',
    description: 'Base de datos Room offline (Entities, DAOs y TypeConverters SQLite)',
    code: `package com.verdulapp.data.local

import android.content.Context
import androidx.room.*
import com.verdulapp.data.local.dao.*
import com.verdulapp.data.local.entity.*

@Database(
    entities = [
        SaleEntity::class,
        OrderEntity::class,
        FiadoEntity::class,
        CashClosingEntity::class
    ],
    version = 1,
    exportSchema = false
)
@TypeConverters(Converters::class)
abstract class AppDatabase : RoomDatabase() {
    abstract fun saleDao(): SaleDao
    abstract fun orderDao(): OrderDao
    abstract fun fiadoDao(): FiadoDao
    abstract fun cashClosingDao(): CashClosingDao

    companion object {
        @Volatile
        private var INSTANCE: AppDatabase? = null

        fun getDatabase(context: Context): AppDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    AppDatabase::class.java,
                    "verdulapp_room_database"
                )
                .fallbackToDestructiveMigration()
                .build()
                INSTANCE = instance
                instance
            }
        }
    }
}`
  },
  {
    fileName: 'app/build.gradle.kts',
    description: 'Dependencias Gradle: Jetpack Compose BOM, Room KSP, Material 3',
    code: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("com.google.devtools.ksp")
}

android {
    namespace = "com.verdulapp"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.verdulapp"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildFeatures {
        compose = true
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.10.01")
    implementation(composeBom)
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")

    // Room Database SQLite
    val roomVersion = "2.6.1"
    implementation("androidx.room:room-runtime:$roomVersion")
    implementation("androidx.room:room-ktx:$roomVersion")
    ksp("androidx.room:room-compiler:$roomVersion")
}`
  },
  {
    fileName: 'AndroidManifest.xml',
    description: 'Manifiesto con permisos de micrófono y consulta a WhatsApp',
    code: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.INTERNET" />

    <queries>
        <package android:name="com.whatsapp" />
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="https" android:host="wa.me" />
        </intent>
    </queries>

    <application
        android:allowBackup="true"
        android:label="VerdulApp"
        android:theme="@style/Theme.VerdulApp">
        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>`
  }
];

export const KotlinCodeViewerModal: React.FC<KotlinCodeViewerModalProps> = ({
  isOpen,
  onClose
}) => {
  const [selectedFileIdx, setSelectedFileIdx] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);
  const [showInstructions, setShowInstructions] = useState<boolean>(false);

  if (!isOpen) return null;

  const activeFile = KOTLIN_FILES[selectedFileIdx];

  const handleCopy = () => {
    sounds.playTap();
    navigator.clipboard.writeText(activeFile.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    sounds.playTap();
    const blob = new Blob([activeFile.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeFile.fileName.replace(/\s*\(.*\)/, '');
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in">
      <div className="bg-slate-900 text-white w-full max-w-4xl rounded-3xl shadow-2xl border border-slate-800 flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <GitBranch className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Compilación Android APK en GitHub Actions
              </h2>
              <p className="text-xs text-slate-400">
                Flujo de trabajo `.github/workflows/android-build.yml` y proyecto nativo Kotlin
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                sounds.playTap();
                setShowInstructions(!showInstructions);
              }}
              className="text-emerald-400 hover:text-emerald-300 bg-emerald-950/60 border border-emerald-800 text-xs font-semibold px-3 py-1.5 rounded-xl transition-colors"
            >
              {showInstructions ? 'Ver Código' : '📖 Cómo Compilar'}
            </button>
            <button
              onClick={() => {
                sounds.playTap();
                onClose();
              }}
              className="text-slate-400 hover:text-white text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 transition-colors"
            >
              Cerrar
            </button>
          </div>
        </div>

        {/* Step-by-step instructions box */}
        {showInstructions ? (
          <div className="p-6 overflow-y-auto space-y-4 bg-slate-950 text-xs">
            <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-2">
              <Terminal className="w-4 h-4" /> Pasos para compilar el APK en GitHub Actions
            </h3>

            <div className="space-y-3 text-slate-300">
              <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-2">
                <span className="font-bold text-white block">1. Sube el código a tu repositorio de GitHub:</span>
                <p className="text-slate-400">
                  Si estás usando Git en tu terminal o GitHub Desktop:
                </p>
                <div className="bg-slate-950 p-2.5 rounded-xl font-mono text-emerald-300 select-all">
                  git add .<br />
                  git commit -m "feat: proyecto Android VerdulApp con GitHub Actions"<br />
                  git push origin main
                </div>
              </div>

              <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-2">
                <span className="font-bold text-white block">2. GitHub Actions se activa automáticamente:</span>
                <p className="text-slate-400">
                  El archivo <code className="text-emerald-400">.github/workflows/android-build.yml</code> ya está configurado en tu proyecto. Al hacer <code className="text-emerald-400">push</code>, GitHub levantará una máquina Ubuntu, instalará JDK 17, ejecutará <code className="text-emerald-400">./gradlew assembleDebug</code> y compilará el APK nativo.
                </p>
              </div>

              <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800 space-y-2">
                <span className="font-bold text-white block">3. Descargar el archivo APK (.apk):</span>
                <p className="text-slate-400">
                  Entra a tu repositorio en GitHub &gt; ve a la pestaña <b>Actions</b> &gt; haz clic en la ejecución "Compilar APK Android" &gt; al final de la página encontrarás en <b>Artifacts</b> el archivo <b>VerdulApp-Android-Debug-APK</b> listo para descargar e instalar en tu celular Android.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* File Tabs */}
            <div className="flex items-center gap-1.5 p-2 bg-slate-950 overflow-x-auto border-b border-slate-800">
              {KOTLIN_FILES.map((file, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    sounds.playTap();
                    setSelectedFileIdx(idx);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all ${
                    selectedFileIdx === idx
                      ? 'bg-emerald-600 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  <FileCode className="w-3.5 h-3.5" />
                  <span>{file.fileName}</span>
                </button>
              ))}
            </div>

            {/* Active file description & actions */}
            <div className="p-3 bg-slate-850 px-4 flex items-center justify-between gap-3 text-xs border-b border-slate-800">
              <span className="text-slate-300 truncate">{activeFile.description}</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleCopy}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg flex items-center gap-1 text-xs font-semibold transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copiado' : 'Copiar'}</span>
                </button>
                <button
                  onClick={handleDownload}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg flex items-center gap-1 text-xs font-semibold transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar</span>
                </button>
              </div>
            </div>

            {/* Code Content */}
            <div className="flex-1 overflow-auto p-4 bg-slate-950 font-mono text-xs text-emerald-300 leading-relaxed selection:bg-emerald-800">
              <pre>
                <code>{activeFile.code}</code>
              </pre>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
