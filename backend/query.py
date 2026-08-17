import sqlite3

conn = sqlite3.connect('/home/matze/carlofolio/backend/etf_tracker_debug.db')
c = conn.cursor()

print("--- INVESTMENTS ---")
for row in c.execute("SELECT * FROM investments"):
    print(row)

print("\n--- TRANSACTIONS (limit 10) ---")
for row in c.execute("SELECT * FROM transactions LIMIT 10"):
    print(row)

conn.close()
