import os
import shutil
import json

def setup_project_cloud():
    print("--- Démarrage de la configuration (Mode Cloud GitHub) ---")

    # 1. Créer le dossier www et copier les fichiers web utiles
    os.makedirs("www", exist_ok=True)
    
    excluded_files = {
        "package.json", "package-lock.json", "capacitor.config.json",
        "setup_env.py", "fix.py", "BUILD.py", "PYTHON.py", "README.md"
    }
    web_extensions = (".html", ".css", ".js", ".png", ".jpg", ".jpeg", ".svg", ".ico", ".json", ".webmanifest")

    for item in os.listdir("."):
        if os.path.isfile(item) and item not in excluded_files and item.endswith(web_extensions):
            shutil.copy2(item, os.path.join("www", item))
            print(f"Fichier copié vers www/ : {item}")

    web_folders = ["css", "js", "img", "images", "assets", "fonts"]
    for folder in web_folders:
        if os.path.isdir(folder):
            dest = os.path.join("www", folder)
            if os.path.exists(dest):
                shutil.rmtree(dest)
            shutil.copytree(folder, dest)
            print(f"Dossier copié vers www/ : {folder}")

    # 2. Créer package.json directement (sans appel à npm)
    package_data = {
        "name": "gestion-notes",
        "version": "1.0.0",
        "description": "Application Gestion des Notes",
        "main": "index.html",
        "dependencies": {
            "@capacitor/android": "^6.0.0",
            "@capacitor/cli": "^6.0.0",
            "@capacitor/core": "^6.0.0"
        }
    }
    with open("package.json", "w", encoding="utf-8") as f:
        json.dump(package_data, f, indent=2)
    print("Fichier package.json créé.")

    # 3. Générer capacitor.config.json
    config = {
        "appId": "com.gestion.notes",
        "appName": "Gestion Notes",
        "webDir": "www",
        "bundledWebRuntime": False
    }
    with open("capacitor.config.json", "w", encoding="utf-8") as f:
        json.dump(config, f, indent=2)
    print("Fichier capacitor.config.json créé.")

    # 4. Créer .gitignore
    gitignore_content = """node_modules/
android/
.DS_Store
*.bak
"""
    with open(".gitignore", "w", encoding="utf-8") as f:
        f.write(gitignore_content)
    print("Fichier .gitignore créé.")

    # 5. Créer le workflow GitHub Actions (.github/workflows/build-apk.yml)
    os.makedirs(os.path.join(".github", "workflows"), exist_ok=True)
    workflow_yml = """name: Build Android APK

on:
  push:
    branches: [ main ]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 21
        uses: actions/setup-java@v4
        with:
          java-version: '21'
          distribution: 'temurin'

      - name: Set up Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '24'

      - name: Sync web files to www
        run: |
          mkdir -p www
          cp -r *.html www/ 2>/dev/null || true
          cp -r css js img images assets fonts www/ 2>/dev/null || true

      - name: Install dependencies
        run: npm install --legacy-peer-deps

      - name: Add Android platform and sync
        run: |
          npx cap add android
          npx cap sync android

      - name: Build Debug APK
        run: |
          cd android
          chmod +x gradlew
          ./gradlew assembleDebug

      - name: Upload APK
        uses: actions/upload-artifact@v4
        with:
          name: app-debug
          path: android/app/build/outputs/apk/debug/app-debug.apk
"""
    workflow_path = os.path.join(".github", "workflows", "build-apk.yml")
    with open(workflow_path, "w", encoding="utf-8", newline="\n") as f:
        f.write(workflow_yml)
    print(f"Workflow GitHub Actions créé : {workflow_path}")

    print("\n--- Terminé avec succès ! ---")
    print("Ouvrez maintenant GitHub Desktop, faites 'Commit to main' puis 'Push origin'.")

if __name__ == "__main__":
    setup_project_cloud()