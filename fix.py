import os
import json

def setup_online_apk():
    print("--- Configuration de l'APK connecté à GitHub Pages ---")

    # 1. Créer un dossier www minimal (requis par Capacitor lors du build)
    os.makedirs("www", exist_ok=True)
    with open(os.path.join("www", "index.html"), "w", encoding="utf-8") as f:
        f.write("<!DOCTYPE html><html><body>Chargement de Gestion Notes...</body></html>")

    # 2. Créer package.json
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

    # 3. Configurer capacitor.config.json avec le lien GitHub Pages exact
    config = {
        "appId": "com.gestion.notes",
        "appName": "Gestion Notes",
        "webDir": "www",
        "bundledWebRuntime": False,
        "server": {
            "url": "https://mohamedieea.github.io/Gestion_Notes_Web/",
            "cleartext": True
        }
    }
    with open("capacitor.config.json", "w", encoding="utf-8") as f:
        json.dump(config, f, indent=2)

    # 4. Créer .gitignore
    gitignore_content = """node_modules/
android/
.DS_Store
*.bak
"""
    with open(".gitignore", "w", encoding="utf-8") as f:
        f.write(gitignore_content)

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

    print("Configuration terminée ! Lancez maintenant Commit et Push sur GitHub Desktop.")

if __name__ == "__main__":
    setup_online_apk()