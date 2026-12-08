import os
import shutil


def backup_file(path):
    if os.path.exists(path):
        shutil.copy2(path, path + ".bak_apply_fn")
        print(f"Sauvegarde créée : {path}.bak_apply_fn")


def patch_functions_js():
    path = os.path.join("js", "functions.js")
    if not os.path.exists(path):
        print(f"Fichier introuvable : {path}")
        return
    backup_file(path)

    with open(path, "r", encoding="utf-8") as f:
        content = f.read()

    end_marker = "class ExportService {"
    end_idx = content.find(end_marker)
    if end_idx == -1:
        print("Impossible de localiser 'class ExportService {' dans js/functions.js")
        return

    candidates = [
        content.find("  _applyParsedStudentsToClass("),
        content.find("  importSingleFile("),
        content.find("  async importSingleFile("),
        content.find("  async importMultipleFiles("),
    ]
    valid_starts = [idx for idx in candidates if idx != -1 and idx < end_idx]

    if not valid_starts:
        print("Impossible de localiser la zone d'importation dans js/functions.js")
        return

    start_idx = min(valid_starts)

    complete_import_methods = '''  _applyParsedStudentsToClass(parsed, finalClass, replaceExisting = false) {
    if (!this.store.state.config.classes.includes(finalClass)) {
      this.store.state.config.classes.push(finalClass);
    }

    let existing = this.store.getClassStudents(finalClass);
    if (replaceExisting) {
      existing = [];
      this.store.state.students[finalClass] = existing;
    }

    parsed.students.forEach((item) => {
      let stu = existing.find((s) => s.matricule === item.matricule);
      if (!stu) {
        const num = existing.length + 1;
        stu = {
          numero: num,
          massar_id: item.massar_id || "",
          matricule: item.matricule,
          nom: item.nom,
          date_naiss: item.date_naiss,
          groupe: num % 2 === 1 ? "G1" : "G2",
          poste: `P${Math.floor((num - 1) / 2) + 1}`,
          seat: ((num - 1) % 2) + 1,
          bonus: 0,
          notes: {
            S1: createEmptySemNotes(),
            S2: createEmptySemNotes()
          },
          absences: []
        };
        existing.push(stu);
      } else if (item.date_naiss) {
        stu.date_naiss = item.date_naiss;
      }

      if (item.notesForSem) {
        const semKey = item.semester || "S1";
        stu.notes[semKey] = {
          ...createEmptySemNotes(),
          ...(replaceExisting ? {} : (stu.notes[semKey] || {}))
        };
        Object.entries(item.notesForSem).forEach(([field, val]) => {
          if (val !== "") {
            stu.notes[semKey][field] = val;
            if (field === "cc3") {
              stu.notes[semKey].tp = val;
            }
          }
        });
      }
    });

    if (!this.store.state.massar_meta) this.store.state.massar_meta = {};
    if (parsed.meta) {
      this.store.state.massar_meta[finalClass] = parsed.meta;
    }

    this.store.save();
    return {
      status: "IMPORTED",
      count: parsed.students.length,
      className: finalClass,
      semester: parsed.semester
    };
  }

  async importSingleFile(file, targetClass, useDetectedClassIfPresent = true, conflictResolver = null) {
    const parsed = await this.parseWorkbookFile(file);
    if (parsed.students.length === 0) {
      throw new Error("Aucun élève (Code Massar + Nom) détecté dans ce fichier Excel.");
    }

    const finalClass =
      useDetectedClassIfPresent && parsed.detectedClass
        ? parsed.detectedClass
        : targetClass;

    const currentConfig = this.store.state.config.classes || [];
    const norm = (s) => String(s || "").toUpperCase().replace(/[\\s_-]+/g, "");
    const existingMatch = currentConfig.find((c) => norm(c) === norm(finalClass));

    if (!existingMatch) {
      const freeEmptyClass = currentConfig.find(
        (c) => this.store.getClassStudents(c).length === 0
      );
      if (freeEmptyClass) {
        const idx = currentConfig.indexOf(freeEmptyClass);
        if (idx !== -1) {
          currentConfig[idx] = finalClass;
        }
        if (this.store.state.students[freeEmptyClass] !== undefined) {
          delete this.store.state.students[freeEmptyClass];
        }
        return this._applyParsedStudentsToClass(parsed, finalClass, true);
      }
      return this._applyParsedStudentsToClass(parsed, finalClass, false);
    }

    const currentStudents = this.store.getClassStudents(existingMatch);
    if (currentStudents.length === 0) {
      return this._applyParsedStudentsToClass(parsed, existingMatch, false);
    }

    const shouldReplace =
      typeof conflictResolver === "function"
        ? await conflictResolver(existingMatch, currentStudents.length, parsed.students.length)
        : confirm(
            `La classe "${existingMatch}" existe déjà (${currentStudents.length} élève(s)).\\n\\nCliquez sur OK pour REMPLACER, ou Annuler pour IGNORER.`
          );

    if (!shouldReplace) {
      return {
        status: "IGNORED",
        count: 0,
        className: existingMatch,
        semester: parsed.semester
      };
    }

    return this._applyParsedStudentsToClass(parsed, existingMatch, true);
  }

  async importMultipleFiles(files, conflictResolver = null, selectedClasses = null) {
    const configuredClasses = this.store.state.config.classes || [];
    const norm = (s) => String(s || "").toUpperCase().replace(/[\\s_-]+/g, "");
    const selectedSet =
      Array.isArray(selectedClasses) && selectedClasses.length > 0
        ? new Set(selectedClasses.map((c) => norm(c)))
        : null;

    let totalImported = 0;
    let ignoredCount = 0;
    const claimedEmptyClasses = new Set();

    const parsedItems = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const parsed = await this.parseWorkbookFile(file);
      if (!parsed.students || parsed.students.length === 0) continue;

      const upperName = norm(file.name);
      const exactOrNameClass =
        (parsed.detectedClass &&
          configuredClasses.find((c) => norm(c) === norm(parsed.detectedClass))) ||
        configuredClasses.find((c) => upperName.includes(norm(c))) ||
        null;

      const candidateClass =
        parsed.detectedClass ||
        exactOrNameClass ||
        (Array.isArray(selectedClasses) && selectedClasses[i % selectedClasses.length]) ||
        configuredClasses[i % configuredClasses.length];

      if (!candidateClass) continue;

      const existsInConfig = configuredClasses.some((c) => norm(c) === norm(candidateClass));
      const matchedExistingName =
        configuredClasses.find((c) => norm(c) === norm(candidateClass)) || candidateClass;
      const currentCount = existsInConfig
        ? this.store.getClassStudents(matchedExistingName).length
        : 0;

      let step = 2;
      if (!existsInConfig) {
        step = 0;
      } else if (currentCount === 0) {
        step = 1;
      } else {
        step = 3;
      }

      parsedItems.push({ file, parsed, candidateClass, matchedExistingName, step });
    }

    parsedItems.sort((a, b) => a.step - b.step);

    for (const item of parsedItems) {
      const { parsed, candidateClass, step } = item;
      const currentConfig = this.store.state.config.classes || [];
      const existingMatch = currentConfig.find((c) => norm(c) === norm(candidateClass));

      if (step === 0 && !existingMatch) {
        const emptyCandidates = currentConfig.filter(
          (c) => !claimedEmptyClasses.has(c) && this.store.getClassStudents(c).length === 0
        );
        const preferredEmpty = selectedSet
          ? emptyCandidates.find((c) => selectedSet.has(norm(c))) || emptyCandidates[0]
          : emptyCandidates[0];

        if (preferredEmpty) {
          claimedEmptyClasses.add(preferredEmpty);
          const idx = currentConfig.indexOf(preferredEmpty);
          if (idx !== -1) {
            currentConfig[idx] = candidateClass;
          }
          if (this.store.state.students[preferredEmpty] !== undefined) {
            delete this.store.state.students[preferredEmpty];
          }
          const res = this._applyParsedStudentsToClass(parsed, candidateClass, true);
          totalImported += res.count;
          continue;
        }
      }

      const targetName = existingMatch || candidateClass;
      const nowExists = currentConfig.includes(targetName);
      const currentStudents = this.store.getClassStudents(targetName);
      const isEmptyClass = currentStudents.length === 0;

      if (!nowExists || isEmptyClass) {
        if (nowExists && isEmptyClass) {
          claimedEmptyClasses.add(targetName);
        }
        const res = this._applyParsedStudentsToClass(parsed, targetName, false);
        totalImported += res.count;
      } else {
        const shouldReplace =
          typeof conflictResolver === "function"
            ? await conflictResolver(targetName, currentStudents.length, parsed.students.length)
            : confirm(
                `La classe "${targetName}" existe déjà (${currentStudents.length} élève(s)).\\n\\nCliquez sur OK pour REMPLACER, ou Annuler pour IGNORER.`
              );

        if (!shouldReplace) {
          ignoredCount++;
        } else {
          const res = this._applyParsedStudentsToClass(parsed, targetName, true);
          totalImported += res.count;
        }
      }
    }

    return { totalImported, ignoredCount };
  }
}

'''

    content = content[:start_idx] + complete_import_methods + content[end_idx:]
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)
    print("✅ _applyParsedStudentsToClass, importSingleFile et importMultipleFiles restaurés dans js/functions.js.")


if __name__ == "__main__":
    patch_functions_js()