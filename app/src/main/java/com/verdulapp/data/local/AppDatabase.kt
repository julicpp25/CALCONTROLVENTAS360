package com.verdulapp.data.local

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
}
