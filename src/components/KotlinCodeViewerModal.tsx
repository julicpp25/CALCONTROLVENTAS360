import React, { useState } from 'react';
import {
  Code,
  Copy,
  Check,
  Download,
  FileCode,
  Layers,
  Sparkles,
  Smartphone
} from 'lucide-react';
import { sounds } from '../utils/audioAndVoice';

interface KotlinCodeViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const KOTLIN_FILES = [
  {
    fileName: 'AppDatabase.kt',
    description: 'Room Database Singleton con Entities y TypeConverters para almacenamiento local offline',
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
    fileName: 'SaleDao.kt',
    description: 'Data Access Object (DAO) de Room para registro de ventas por voz y pedidos',
    code: `package com.verdulapp.data.local.dao

import androidx.room.*
import com.verdulapp.data.local.entity.SaleEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface SaleDao {
    @Query("SELECT * FROM sales ORDER BY createdAt DESC")
    fun getAllSales(): Flow<List<SaleEntity>>

    @Query("SELECT * FROM sales WHERE dateStr = :dateStr ORDER BY createdAt DESC")
    fun getSalesByDate(dateStr: String): Flow<List<SaleEntity>>

    @Query("SELECT SUM(total) FROM sales WHERE dateStr = :dateStr AND paymentMethod = :method")
    suspend fun getTotalByMethod(dateStr: String, method: String): Double?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertSale(sale: SaleEntity): Long

    @Delete
    suspend fun deleteSale(sale: SaleEntity)
}`
  },
  {
    fileName: 'SaleEntity.kt',
    description: 'Entidad Room para ventas con items serializados y métodos de pago',
    code: `package com.verdulapp.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import java.util.Date

@Entity(tableName = "sales")
data class SaleEntity(
    @PrimaryKey val id: String,
    val createdAt: Long = System.currentTimeMillis(),
    val dateStr: String, // YYYY-MM-DD
    val total: Double,
    val paymentMethod: String, // EFECTIVO, SINPE, TARJETA, FIADO
    val cashierRole: String,   // ADMIN, VENDEDOR
    val cashierName: String,
    val customerName: String? = null,
    val customerPhone: String? = null,
    val source: String,        // VOZ, PEDIDO_WHATSAPP
    val itemsJson: String,     // JSON serializado de ítems
    val notes: String? = null
)`
  },
  {
    fileName: 'VoiceSalesScreen.kt',
    description: 'Composable Jetpack Compose para cuenta rápida por voz y TTS en español',
    code: `package com.verdulapp.ui.screens

import android.app.Activity
import android.content.Intent
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun VoiceSalesScreen(
    onSaleCompleted: (Double) -> Unit
) {
    val context = LocalContext.current
    var spokenItems by remember { mutableStateOf(listOf<Pair<String, Double>>()) }
    var tts: TextToSpeech? by remember { mutableStateOf(null) }

    // Inicializar Text-to-Speech en Español
    DisposableEffect(Unit) {
        tts = TextToSpeech(context) { status ->
            if (status == TextToSpeech.SUCCESS) {
                tts?.language = Locale("es", "CR")
            }
        }
        onDispose {
            tts?.stop()
            tts?.shutdown()
        }
    }

    // Launcher de reconocimiento de voz de Android en Español
    val voiceLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val spokenText = result.data
                ?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
                ?.firstOrNull() ?: ""

            // Si dice "sumar", calcular y anunciar por voz
            if (spokenText.contains("sumar", ignoreCase = true) || spokenText.contains("total", ignoreCase = true)) {
                val total = spokenItems.sumOf { it.second }
                tts?.speak("Total de la venta: $total colones. Venta guardada.", TextToSpeech.QUEUE_FLUSH, null, null)
                onSaleCompleted(total)
                spokenItems = emptyList()
            } else {
                // Parsear monto numérico de la frase
                val regex = Regex("(\\\\d+(?:[.,]\\\\d+)?)")
                val match = regex.find(spokenText)
                if (match != null) {
                    val amount = match.value.replace(',', '.').toDoubleOrNull() ?: 0.0
                    spokenItems = spokenItems + Pair(spokenText, amount)
                }
            }
        }
    }

    fun startListening() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-ES")
            putExtra(RecognizerIntent.EXTRA_PROMPT, "Diga el producto y monto, o diga 'SUMAR'")
        }
        voiceLauncher.launch(intent)
    }

    Scaffold(
        floatingActionButton = {
            LargeFloatingActionButton(
                onClick = { startListening() },
                containerColor = MaterialTheme.colorScheme.primary
            ) {
                Icon(Icons.Default.Mic, contentDescription = "Dictar por voz", modifier = Modifier.size(36.dp))
            }
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .padding(16.dp)
        ) {
            Text(
                text = "Cuenta Rápida por Voz",
                style = MaterialTheme.typography.headlineMedium
            )
            Text(
                text = "Escucha montos en español. Diga 'sumar' para totalizar.",
                style = MaterialTheme.typography.bodySmall,
                color = Color.Gray
            )

            Spacer(modifier = Modifier.height(16.dp))

            LazyColumn(modifier = Modifier.weight(1f)) {
                items(spokenItems) { item ->
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 4.dp)
                    ) {
                        Row(
                            modifier = Modifier
                                .padding(16.dp)
                                .fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(text = item.first)
                            Text(text = "₡\${item.second}")
                        }
                    }
                }
            }

            val total = spokenItems.sumOf { it.second }
            Button(
                onClick = {
                    tts?.speak("Total: $total colones", TextToSpeech.QUEUE_FLUSH, null, null)
                    onSaleCompleted(total)
                    spokenItems = emptyList()
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp),
                enabled = spokenItems.isNotEmpty()
            ) {
                Text(text = "SUMAR Y COBRAR: ₡$total")
            }
        }
    }
}`
  },
  {
    fileName: 'build.gradle.kts',
    description: 'Configuración Gradle con Room KSP, Jetpack Compose y Material 3',
    code: `plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.ksp)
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
    // Jetpack Compose & Material 3
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.ui)
    implementation(libs.androidx.material3)
    implementation(libs.androidx.material.icons.extended)

    // Room Database SQLite Offline
    val roomVersion = "2.6.1"
    implementation("androidx.room:room-runtime:$roomVersion")
    implementation("androidx.room:room-ktx:$roomVersion")
    ksp("androidx.room:room-compiler:$roomVersion")

    // Coroutines & Lifecycle
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.kotlinx.coroutines.android)
}`
  }
];

export const KotlinCodeViewerModal: React.FC<KotlinCodeViewerModalProps> = ({
  isOpen,
  onClose
}) => {
  const [selectedFileIdx, setSelectedFileIdx] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);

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
    link.download = activeFile.fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in">
      <div className="bg-slate-900 text-white w-full max-w-3xl rounded-3xl shadow-2xl border border-slate-800 flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Code className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Código Nativo Android Kotlin & Jetpack Compose (Room)
              </h2>
              <p className="text-xs text-slate-400">
                Archivos nativos listos para compilar en Android Studio
              </p>
            </div>
          </div>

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
              <span>Descargar .kt</span>
            </button>
          </div>
        </div>

        {/* Code Content */}
        <div className="flex-1 overflow-auto p-4 bg-slate-950 font-mono text-xs text-emerald-300 leading-relaxed selection:bg-emerald-800">
          <pre>
            <code>{activeFile.code}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
