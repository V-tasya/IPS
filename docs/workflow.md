# Git Workflow

## Typy gałęzi

Każda nowa gałąź musi zaczynać się od prefiksu określającego typ pracy:

| Prefiks | Opis |
|---------|------|
| `feature` | Nowa funkcjonalność lub opcja w aplikacji |
| `bugfix` | Naprawa błędu lub usterki w kodzie |
| `refactor` | Zmiana struktury lub jakości kodu bez zmiany działania |
| `docs` | Aktualizacja lub dodanie dokumentacji |
| `test` | Dodanie nowych testów lub zmiana istniejących |
| `ci` | Zmiany w konfiguracji CI/CD, automatyzacji i wdrożeniach |

## Schemat gałęzi

Dla każdego zadania (issue) **twórz osobną gałąź**:

```
{typ}/issue-{numer_zadania}-{krótki_opis_zmian}
```

**Przykład:** `feature/issue-6-add-dark-theme`

## Aktualizacja gałęzi (Rebase)

Przed zmianami zatwierdzić wszystkie zmiany, następnie:

```bash
git checkout master
git pull
git checkout {nazwa_gałęzi}
git rebase master
git push origin {nazwa_gałęzi} --force-with-lease
```

## Format wiadomości commitów

```
<typ>: <krótki opis>
```

| Typ | Opis | Przykład |
|-----|------|----------|
| `feat` | Nowa funkcjonalność | `feat: add dark theme toggle` |
| `fix` | Naprawa błędu | `fix: resolve login validation error` |
| `refactor` | Zmiana kodu bez zmiany działania | `refactor: simplify auth logic` |
| `docs` | Zmiana dokumentacji | `docs: update API setup guide` |
| `style` | Formatowanie kodu | `style: fix indentation in helpers` |
| `test` | Dodanie/zmiana testów | `test: add login form tests` |
| `chore` | Zmiany zależności, konfiguracja | `chore: update dependencies` |

**Zasady:**
- Zacznij od małej litery
- Nie stawiaj kropki na końcu
- Użyj trybu rozkazującego (`add`, nie `added`)

## Scalanie PR (Squash and Merge)

### Tytuł PR'a

```
[issue-{numer}] {typ}: {opis}
```

**Przykład:** `[issue-6] feat: add dark theme support`

### Opis PR'a

Aby automatycznie zamknąć Issue po scaleniu, dodaj w **opisie PR**:

```
Closes #6
```

### Commit w Master

GitHub automatycznie wygeneruje:

```
[issue-6] feat: add dark theme support (#42)
```

Po kliknięciu "Squash and merge" potwierdź wiadomość bez zmian.

**Ważne:**
- Tytuł PR'a musi spełniać schemat od początku
- Nigdy nie zmieniaj wygenerowanej wiadomości
- Tylko "Squash and merge", nie "Merge commit"