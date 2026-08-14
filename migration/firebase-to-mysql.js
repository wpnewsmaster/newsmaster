/**
 * WP NewsMaster - Firebase Firestore to MySQL Migration Script
 * 
 * Instructions:
 * 1. Ensure Firebase Admin SDK credentials and MySQL connection are configured.
 * 2. Run: node migration/firebase-to-mysql.js
 * 3. Does NOT delete Firestore data (safe migration).
 * 4. Fully idempotent: Can be run multiple times without creating duplicates.
 */

const admin = require('firebase-admin');
const mysql = require('mysql2/promise');

if (!admin.apps.length) {
    admin.initializeApp();
}
const db = admin.firestore();

async function runMigration() {
    console.log('[MIGRATION] Starting Firebase to MySQL migration...');

    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASS || '',
        database: process.env.DB_NAME || 'wpnewsmaster_licensing'
    });

    try {
        await connection.beginTransaction();

        // 1. Migrate Users
        console.log('[MIGRATION] Migrating users...');
        const usersSnapshot = await db.collection('users').get();
        const userUidToMySQLId = {};

        for (const doc of usersSnapshot.docs) {
            const data = doc.data();
            const firebaseUid = doc.id;
            const email = data.email || 'unknown@domain.com';
            const displayName = data.displayName || data.name || null;
            const role = data.role || 'customer';

            const [result] = await connection.execute(
                `INSERT INTO users (firebase_uid, email, display_name, role) 
                 VALUES (?, ?, ?, ?) 
                 ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), role = VALUES(role)`,
                [firebaseUid, email, displayName, role]
            );

            let userId = result.insertId;
            if (!userId) {
                const [rows] = await connection.execute('SELECT id FROM users WHERE email = ?', [email]);
                if (rows.length > 0) userId = rows[0].id;
            }
            userUidToMySQLId[firebaseUid] = userId;
        }
        console.log(`[MIGRATION] Migrated ${usersSnapshot.size} users.`);

        // 2. Migrate Orders
        console.log('[MIGRATION] Migrating orders...');
        const ordersSnapshot = await db.collection('orders').get();
        for (const doc of ordersSnapshot.docs) {
            const data = doc.data();
            const firebaseUid = data.userId || data.uid;
            const userId = userUidToMySQLId[firebaseUid] || 1;
            const planId = data.planId || 'standard';
            const planName = data.planName || 'Standard Plan';
            const amount = parseFloat(data.amount || 0.00);
            const currency = data.currency || 'USD';
            const status = data.status || 'completed';
            const transactionId = doc.id;

            await connection.execute(
                `INSERT INTO orders (user_id, plan_id, plan_name, amount, currency, status, transaction_id)
                 VALUES (?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE status = VALUES(status), amount = VALUES(amount)`,
                [userId, planId, planName, amount, currency, status, transactionId]
            );
        }
        console.log(`[MIGRATION] Migrated ${ordersSnapshot.size} orders.`);

        // 3. Migrate Licenses & Bound Sites
        console.log('[MIGRATION] Migrating licenses...');
        const licensesSnapshot = await db.collection('licenses').get();

        for (const doc of licensesSnapshot.docs) {
            const data = doc.data();
            const licenseKey = data.licenseKey || doc.id;
            const firebaseUid = data.userId || data.uid;
            const userId = userUidToMySQLId[firebaseUid] || 1;
            const planId = data.planId || 'standard';
            const status = data.status || 'unactivated';
            const isTrial = data.isTrial ? 1 : 0;
            const totalQuota = data.publishLimit || data.effectiveQuota || 500;
            const usedQuota = data.publishedCount || data.usedQuota || 0;
            const expiresAt = data.expiry || data.expiresAt ? new Date(data.expiry || data.expiresAt) : new Date(Date.now() + 30*86400000);

            const [licResult] = await connection.execute(
                `INSERT INTO licenses (license_key, user_id, plan_id, status, is_trial, total_quota, used_quota, expires_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE status = VALUES(status), total_quota = VALUES(total_quota), used_quota = VALUES(used_quota), expires_at = VALUES(expires_at)`,
                [licenseKey, userId, planId, status, isTrial, totalQuota, usedQuota, expiresAt]
            );

            let licenseId = licResult.insertId;
            if (!licenseId) {
                const [rows] = await connection.execute('SELECT id FROM licenses WHERE license_key = ?', [licenseKey]);
                if (rows.length > 0) licenseId = rows[0].id;
            }

            // Migrate bound sites if present
            if (data.boundDomain) {
                await connection.execute(
                    `INSERT INTO license_sites (license_id, domain, site_url, is_active) VALUES (?, ?, ?, 1)
                     ON DUPLICATE KEY UPDATE is_active = 1`,
                    [licenseId, data.boundDomain, data.siteUrl || ('https://' + data.boundDomain)]
                );
            }
        }
        console.log(`[MIGRATION] Migrated ${licensesSnapshot.size} licenses.`);

        await connection.commit();
        console.log('[MIGRATION] SUCCESS: Firebase to MySQL data migration completed successfully (Source data untouched).');

    } catch (error) {
        await connection.rollback();
        console.error('[MIGRATION] FAILED: Rolled back transaction due to error:', error);
    } finally {
        await connection.end();
    }
}

if (require.main === module) {
    runMigration();
}

module.exports = runMigration;
