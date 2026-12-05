package com.verdulapp.data.local.dao

import androidx.room.*
import com.verdulapp.data.local.entity.CashClosingEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface CashClosingDao {
    @Query("SELECT * FROM cash_closings ORDER BY dateStr DESC")
    fun getAllClosings(): Flow<List<CashClosingEntity>>

    @Query("SELECT * FROM cash_closings WHERE dateStr = :dateStr LIMIT 1")
    suspend fun getClosingByDate(dateStr: String): CashClosingEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertClosing(closing: CashClosingEntity): Long
}
