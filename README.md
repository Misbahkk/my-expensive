# Mera Khata

Monthly expense, savings and money-held-for-others tracker. Plain HTML/CSS/JS with no build step.

- Your own categories, no fixed budgets
- Monthly and total savings (last 2, 3, 5, 12 months or all)
- A separate balance for each person whose money you hold, or who owes you
- Excel (.xlsx) download for one month or all records
- Works offline and can be added to the phone home screen

## Deployment

Every push to `main` runs the tests and deploys to GitHub Pages (`.github/workflows/pages.yml`).

## Cloud backup (one-time setup)

This repo holds only the code. Data goes to a **separate private repo**.

1. Create a **private** repo named `khata-data` with a README.
2. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token.
3. Repository access: **Only select repositories** → `khata-data`.
4. Repository permissions → **Contents: Read and write**. Nothing else.
5. In the app, open Settings → Cloud backup, enter `username/khata-data` and the token, then press **Connect & sync**.

Repeat step 5 on each new phone or laptop. If the token expires, create a new one and enter it again.
The token is stored only in your browser. Never share it or put it in the code.

## Test

    node tests/test.js
