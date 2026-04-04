DELETE FROM synced_transactions WHERE payment_status = 'cancelled';
UPDATE synced_transactions SET payment_method = 'subscription' WHERE payment_method IS NULL;