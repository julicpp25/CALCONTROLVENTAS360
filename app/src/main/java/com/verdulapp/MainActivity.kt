package com.verdulapp

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.lifecycleScope
import com.verdulapp.data.local.AppDatabase
import com.verdulapp.data.local.entity.*
import com.verdulapp.ui.theme.VerdulAppTheme
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.util.*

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
                    onSpeak = { text -> speakOut(text) },
                    onOpenWhatsApp = { phone, msg -> openWhatsApp(phone, msg) }
                )
            }
        }
    }

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            tts?.language = Locale("es", "ES")
        }
    }

    private fun speakOut(text: String) {
        tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "VerdulAppTTS")
    }

    private fun openWhatsApp(phone: String, message: String) {
        try {
            val cleanPhone = phone.replace(Regex("[^0-9]"), "")
            val uri = if (cleanPhone.isNotEmpty()) {
                Uri.parse("https://wa.me/$cleanPhone?text=\${Uri.encode(message)}")
            } else {
                Uri.parse("https://wa.me/?text=\${Uri.encode(message)}")
            }
            val intent = Intent(Intent.ACTION_VIEW, uri)
            startActivity(intent)
        } catch (e: Exception) {
            Toast.makeText(this, "No se pudo abrir WhatsApp: \${e.message}", Toast.LENGTH_SHORT).show()
        }
    }

    override fun onDestroy() {
        tts?.stop()
        tts?.shutdown()
        super.onDestroy()
    }
}

enum class ScreenTab {
    VOZ, PEDIDOS, FIADOS, HISTORIAL, CIERRE
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainAppScreen(
    database: AppDatabase,
    onSpeak: (String) -> Unit,
    onOpenWhatsApp: (String, String) -> Unit
) {
    var userRole by remember { mutableStateOf<String?>(null) } // "ADMIN" or "VENDEDOR"
    var userName by remember { mutableStateOf("") }
    var currentTab by remember { mutableStateOf(ScreenTab.VOZ) }

    // If not authenticated, show PIN Screen
    if (userRole == null) {
        PinScreen(
            onSuccess = { role, name ->
                userRole = role
                userName = name
            }
        )
        return
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = "Verdulería & Abarrotes",
                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                        )
                        Text(
                            text = "$userName ($userRole) · Room Offline",
                            style = MaterialTheme.typography.labelSmall,
                            color = Color(0xFFBBF7D0)
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Color(0xFF166534),
                    titleContentColor = Color.White,
                    actionIconContentColor = Color.White
                ),
                actions = {
                    IconButton(onClick = { userRole = null }) {
                        Icon(Icons.Default.Lock, contentDescription = "Bloquear terminal")
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar(containerColor = MaterialTheme.colorScheme.surface) {
                NavigationBarItem(
                    selected = currentTab == ScreenTab.VOZ,
                    onClick = { currentTab = ScreenTab.VOZ },
                    icon = { Icon(Icons.Default.Mic, contentDescription = "Voz") },
                    label = { Text("Voz", fontSize = 10.sp) }
                )
                NavigationBarItem(
                    selected = currentTab == ScreenTab.PEDIDOS,
                    onClick = { currentTab = ScreenTab.PEDIDOS },
                    icon = { Icon(Icons.Default.Message, contentDescription = "Pedidos") },
                    label = { Text("Pedidos", fontSize = 10.sp) }
                )
                NavigationBarItem(
                    selected = currentTab == ScreenTab.FIADOS,
                    onClick = { currentTab = ScreenTab.FIADOS },
                    icon = { Icon(Icons.Default.Layers, contentDescription = "Fiados") },
                    label = { Text("Fiados", fontSize = 10.sp) }
                )
                NavigationBarItem(
                    selected = currentTab == ScreenTab.HISTORIAL,
                    onClick = { currentTab = ScreenTab.HISTORIAL },
                    icon = { Icon(Icons.Default.Receipt, contentDescription = "Historial") },
                    label = { Text("Historial", fontSize = 10.sp) }
                )
                NavigationBarItem(
                    selected = currentTab == ScreenTab.CIERRE,
                    onClick = { currentTab = ScreenTab.CIERRE },
                    icon = { Icon(Icons.Default.Assessment, contentDescription = "Cierre") },
                    label = { Text("Cierre", fontSize = 10.sp) }
                )
            }
        }
    ) { padding ->
        Box(modifier = Modifier.padding(padding).fillMaxSize().padding(16.dp)) {
            when (currentTab) {
                ScreenTab.VOZ -> VoiceSaleComposeScreen(
                    database = database,
                    cashierRole = userRole!!,
                    cashierName = userName,
                    onSpeak = onSpeak
                )
                ScreenTab.PEDIDOS -> WhatsAppOrderComposeScreen(
                    database = database,
                    onOpenWhatsApp = onOpenWhatsApp
                )
                ScreenTab.FIADOS -> FiadosComposeScreen(
                    database = database,
                    onOpenWhatsApp = onOpenWhatsApp
                )
                ScreenTab.HISTORIAL -> SalesHistoryComposeScreen(database = database)
                ScreenTab.CIERRE -> CashClosingComposeScreen(
                    database = database,
                    cashierName = userName,
                    onOpenWhatsApp = onOpenWhatsApp
                )
            }
        }
    }
}

@Composable
fun PinScreen(onSuccess: (String, String) -> Unit) {
    var pin by remember { mutableStateOf("") }
    var errorMsg by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0F172A))
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(top = 32.dp)
        ) {
            Icon(
                Icons.Default.Store,
                contentDescription = null,
                tint = Color(0xFF22C55E),
                modifier = Modifier.size(64.dp)
            )
            Spacer(modifier = Modifier.height(12.dp))
            Text(
                text = "Verdulería & Abarrotes",
                color = Color.White,
                fontSize = 20.sp,
                fontWeight = FontWeight.Bold
            )
            Text(
                text = "Ingrese su PIN de 4 dígitos",
                color = Color.Gray,
                fontSize = 12.sp
            )
        }

        // Indicator
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            for (i in 0 until 4) {
                Box(
                    modifier = Modifier
                        .size(16.dp)
                        .background(
                            if (i < pin.length) Color(0xFF22C55E) else Color(0xFF334155),
                            shape = RoundedCornerShape(8.dp)
                        )
                )
            }
        }

        if (errorMsg.isNotEmpty()) {
            Text(text = errorMsg, color = Color(0xFFEF4444), fontSize = 12.sp)
        }

        // Keypad
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            val rows = listOf(
                listOf("1", "2", "3"),
                listOf("4", "5", "6"),
                listOf("7", "8", "9"),
                listOf("C", "0", "DEL")
            )

            for (row in rows) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    for (key in row) {
                        Button(
                            onClick = {
                                if (key == "C") {
                                    pin = ""
                                    errorMsg = ""
                                } else if (key == "DEL") {
                                    if (pin.isNotEmpty()) pin = pin.dropLast(1)
                                } else {
                                    if (pin.length < 4) {
                                        val newPin = pin + key
                                        pin = newPin
                                        if (newPin.length == 4) {
                                            if (newPin == "1234") {
                                                onSuccess("ADMIN", "Doña Rosa (Admin)")
                                            } else if (newPin == "1111") {
                                                onSuccess("VENDEDOR", "Juan (Vendedor)")
                                            } else {
                                                errorMsg = "PIN incorrecto (Admin: 1234, Vendedor: 1111)"
                                                pin = ""
                                            }
                                        }
                                    }
                                }
                            },
                            modifier = Modifier
                                .weight(1f)
                                .height(60.dp),
                            shape = RoundedCornerShape(16.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF1E293B))
                        ) {
                            Text(text = key, fontSize = 20.sp, fontWeight = FontWeight.Bold, color = Color.White)
                        }
                    }
                }
            }
        }

        Text(
            text = "Acceso rápido: Admin 1234 · Vendedor 1111",
            color = Color.Gray,
            fontSize = 11.sp
        )
    }
}

@Composable
fun VoiceSaleComposeScreen(
    database: AppDatabase,
    cashierRole: String,
    cashierName: String,
    onSpeak: (String) -> Unit
) {
    val coroutineScope = rememberCoroutineScope()
    var items by remember { mutableStateOf(listOf<SaleItem>()) }
    var lastHeard by remember { mutableStateOf("Toque el micrófono y cante precios...") }

    val voiceLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val spoken = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull() ?: ""
            lastHeard = spoken

            if (spoken.contains("sumar", ignoreCase = true) || spoken.contains("total", ignoreCase = true)) {
                val total = items.sumOf { it.subtotal }
                if (total > 0) {
                    val dateStr = SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(Date())
                    val newSale = SaleEntity(
                        id = UUID.randomUUID().toString(),
                        createdAt = System.currentTimeMillis(),
                        dateStr = dateStr,
                        total = total,
                        paymentMethod = "EFECTIVO",
                        cashierRole = cashierRole,
                        cashierName = cashierName,
                        source = "VOZ",
                        itemsJson = "[]"
                    )

                    coroutineScope.launch(Dispatchers.IO) {
                        database.saleDao().insertSale(newSale)
                    }

                    onSpeak("Total de la venta: \${total.toInt()} colones. Venta guardada con éxito.")
                    items = emptyList()
                }
            } else {
                // Parse amount
                val match = Regex("(\\\\d+(?:[.,]\\\\d+)?)").find(spoken)
                if (match != null) {
                    val num = match.value.replace(',', '.').toDoubleOrNull() ?: 1000.0
                    val newItem = SaleItem(
                        id = UUID.randomUUID().toString(),
                        description = spoken.replace(match.value, "").trim().ifEmpty { "Artículo \${items.size + 1}" },
                        quantity = 1.0,
                        unitPrice = num,
                        subtotal = num
                    )
                    items = items + newItem
                }
            }
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Card(
            modifier = Modifier.fillMaxWidth(),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text(text = "Cuenta Rápida por Voz (Español)", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Text(text = lastHeard, fontSize = 12.sp, color = Color.Gray)
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        LazyColumn(modifier = Modifier.weight(1f)) {
            items(items) { item ->
                Card(
                    modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.White)
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp).fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(text = item.description, fontWeight = FontWeight.Medium)
                        Text(text = "₡\${item.subtotal.toInt()}", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        val total = items.sumOf { it.subtotal }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(
                onClick = {
                    val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                        putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-ES")
                        putExtra(RecognizerIntent.EXTRA_PROMPT, "Diga monto o 'SUMAR'")
                    }
                    voiceLauncher.launch(intent)
                },
                modifier = Modifier.weight(1f).height(56.dp),
                shape = RoundedCornerShape(16.dp)
            ) {
                Icon(Icons.Default.Mic, contentDescription = null)
                Spacer(modifier = Modifier.width(6.dp))
                Text("Escuchar Voz")
            }

            Button(
                onClick = {
                    val dateStr = SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(Date())
                    val newSale = SaleEntity(
                        id = UUID.randomUUID().toString(),
                        createdAt = System.currentTimeMillis(),
                        dateStr = dateStr,
                        total = total,
                        paymentMethod = "EFECTIVO",
                        cashierRole = cashierRole,
                        cashierName = cashierName,
                        source = "VOZ",
                        itemsJson = "[]"
                    )
                    coroutineScope.launch(Dispatchers.IO) {
                        database.saleDao().insertSale(newSale)
                    }
                    onSpeak("Total de la venta: \${total.toInt()} colones.")
                    items = emptyList()
                },
                enabled = items.isNotEmpty(),
                modifier = Modifier.weight(1f).height(56.dp),
                shape = RoundedCornerShape(16.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF166534))
            ) {
                Text("Cobrar: ₡\${total.toInt()}", fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
fun WhatsAppOrderComposeScreen(database: AppDatabase, onOpenWhatsApp: (String, String) -> Unit) {
    Text("Módulo de Pedidos WhatsApp y Checklist de Alistado de Bolsas")
}

@Composable
fun FiadosComposeScreen(database: AppDatabase, onOpenWhatsApp: (String, String) -> Unit) {
    Text("Módulo de Fiados a Fin de Semana y Cobro por WhatsApp")
}

@Composable
fun SalesHistoryComposeScreen(database: AppDatabase) {
    Text("Historial de Ventas Diario en Room Database")
}

@Composable
fun CashClosingComposeScreen(database: AppDatabase, cashierName: String, onOpenWhatsApp: (String, String) -> Unit) {
    Text("Cierre Diario de Caja y Envío por WhatsApp")
}
