"""Server-only setup. Never seed public/demo passwords."""
import argparse
import getpass
import re
from .db import init_db, db
from .security import uid, now, hash_password

def main():
    parser=argparse.ArgumentParser()
    sub=parser.add_subparsers(dest="command",required=True)
    sub.add_parser("migrate")
    admin=sub.add_parser("create-admin")
    admin.add_argument("--login", required=True)
    admin.add_argument("--name", required=True)
    reset=sub.add_parser("reset-password")
    reset.add_argument("--login", required=True)
    args=parser.parse_args()
    init_db()
    if args.command=="migrate": print("Schema ready"); return
    key=args.login.strip().lower()
    if not re.fullmatch(r"[a-z0-9_.-]{3,64}",key): parser.error("Invalid username")
    password=getpass.getpass("Password (12+ characters): ")
    if len(password)<12 or len(password)>128 or password!=getpass.getpass("Confirm password: "): parser.error("Password invalid or mismatch")
    with db(True) as conn:
        user=conn.one("SELECT id FROM users WHERE login=?",(key,))
        if args.command=="create-admin":
            if user: parser.error("Username exists")
            if not (2<=len(args.name.strip())<=100): parser.error("Name invalid")
            conn.execute("INSERT INTO users(id,login,name,password_hash,role,department,can_reply,created) VALUES(?,?,?,?,?,?,?,?)",
                         (uid(),key,args.name.strip(),hash_password(password),"admin","المكتب التنفيذي",1,now()))
        else:
            if not user: parser.error("User not found")
            conn.execute("UPDATE users SET password_hash=? WHERE id=?",(hash_password(password),user["id"]))
            conn.execute("DELETE FROM sessions WHERE user_id=?",(user["id"],))
    print("Completed.")
if __name__=="__main__": main()
