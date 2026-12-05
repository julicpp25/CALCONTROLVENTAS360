package com.verdulapp.data.local.dao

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
}
