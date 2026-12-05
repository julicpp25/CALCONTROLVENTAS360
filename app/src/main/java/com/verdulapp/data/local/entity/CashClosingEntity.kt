package com.verdulapp.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "cash_closings")
data class CashClosingEntity(
    @PrimaryKey
    val id: String,
    val dateStr: String, // YYYY-MM-DD
    val closedAt: Long = System.currentTimeMillis(),
    val closedBy: String,
    val initialCashFund: Double,
    val totalCashSales: Double,
    val totalSinpeSales: Double,
    val totalCardSales: Double,
    val totalFiadoSales: Double,
    val totalFiadoCollectedCash: Double,
    val totalExpectedCash: Double,
    val actualCashInDrawer: Double,
    val difference: Double,
    val salesCount: Int,
    val notes: String? = null
)
