package com.verdulapp.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "fiados")
data class FiadoEntity(
    @PrimaryKey
    val id: String,
    val customerName: String,
    val customerPhone: String,
    val originalSaleId: String? = null,
    val originalOrderId: String? = null,
    val createdAt: Long = System.currentTimeMillis(),
    val dueDate: String, // "Fin de semana (Sábado)"
    val originalAmount: Double,
    val remainingAmount: Double,
    val status: String,  // PENDIENTE, PARCIAL, PAGADO
    val notes: String? = null,
    val paymentsJson: String = "[]"
)

data class FiadoPayment(
    val id: String,
    val date: Long,
    val amount: Double,
    val receivedBy: String,
    val paymentMethod: String
)
