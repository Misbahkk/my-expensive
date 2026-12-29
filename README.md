# Mera Khata

Monthly expense, savings aur amanat tracker. Plain HTML/CSS/JS, koi build step nahi.

- Apni marzi ki categories, koi fixed budget nahi
- Monthly aur total savings (2, 3, 5, 12 months ya sab)
- Logon ki amanat / udhaar ka alag hisaab
- Excel (.xlsx) download: ek mahina ya poora record
- Offline chalta hai, phone par "Add to Home screen" ho sakta hai

## GitHub Pages par deploy

Repo → **Settings → Pages → Source: Deploy from a branch → `main` / `(root)` → Save**.

## Cloud backup lagana (ek dafa)

App ki repo mein sirf code hota hai. Data ke liye **alag private repo** banayein.

1. github.com/new → naam `khata-data` → **Private** → "Add a README" tick karein → Create.
2. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token.
3. Repository access: **Only select repositories** → `khata-data`.
4. Permissions → Repository permissions → **Contents: Read and write**. Baqi kuch nahi.
5. App → Settings → Cloud backup mein `username/khata-data` aur token likhein → **Connect & sync**.

Har naye phone/laptop par step 5 dobara karein. Token expire ho to naya bana kar wahi likh dein.
Token sirf aap ke browser mein save hota hai. Isay kisi ko na dein aur code mein kabhi na likhein.

## Test

    node tests/test.js
