-- Add XP reward type for casting a valid vote in a vote category.
ALTER TYPE "XpTransactionType" ADD VALUE IF NOT EXISTS 'VOTE_CAST';
