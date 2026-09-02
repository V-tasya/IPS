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

## Jedna gałąź na issue

Dla każdego zadania (issue)  **lepiej zawsze twórz osobną gałąź**.

## Tworzenie nowej gałęzi

Aby rozpocząć pracę nad nowym zadaniem, utwórz nową gałąź z aktualnej wersji `master` wg schematu:

```
{typ}/issue-{numer_zadania}-{krótki_opis_zmian}
```

**Przykład:**
```
feature/issue-6-add-dark-theme
```

**Polecenia:**
```bash
git checkout master
git pull
git checkout -b {nazwa_gałęzi}
```

## Aktualizacja gałęzi (Rebase)

Jeśli w gałęzi `master` pojawiły się nowe commity, wykonaj rebase, aby zaktualizować swoją gałąź roboczą.

> ⚠️ Przed wykonaniem operacji zatwierdzić wszystkie zmiany.

**Polecenia:**
```bash
git checkout master
git pull
git checkout {nazwa_gałęzi}
git rebase master
```

W przypadku konfliktów rozwiąż je manualnie. Po udanym rebase zaktualizuj gałąź zdalną:

```bash
git push origin {nazwa_gałęzi} --force-with-lease
```

## Format wiadomości commitów

Wiadomość commitu powinna być jasna, zwięzła i opisywać cel zmian wg wzoru:

```
<typ>: <krótki opis>
```

**Dostępne typy:**

| Typ | Opis | Przykład |
|-----|------|----------|
| `feat` | Nowa funkcjonalność | `feat: add dark theme toggle` |
| `fix` | Naprawa błędu | `fix: resolve login validation error` |
| `refactor` | Zmiana kodu bez zmiany działania | `refactor: simplify auth logic` |
| `docs` | Zmiana dokumentacji | `docs: update API setup guide` |
| `style` | Formatowanie kodu | `style: fix indentation in helpers` |
| `test` | Dodanie/zmiana testów | `test: add login form tests` |
| `chore` | Aktualizacja zależności, konfiguracja | `chore: update dependencies` |

**Zasady:**
- Zacznij od małej litery
- Nie stawiaj kropki na końcu
- Używaj trybu rozkazującego (`add`, nie `added` czy `adding`)

## Pull Request - Tytuł

Tytuł PR musi być czytelny i ułatwiać Code Reviewerowi szybkie zrozumienie kontekstu.

**Schemat:**
```
[issue-{numer}] <typ>: <opis w j. angielskim>
```

**Przykłady:**
- `[issue-6] feat: add dark theme support`
- `[issue-12] fix: correct price calculation on checkout`
- `[issue-45] refactor: simplify authentication service`

**Zasady:**
- Zacznij od małej litery
- Nie stawiaj kropki na końcu
- Opis powinien krótko wyjaśnić **co** i **po co**

## Scalanie Pull Requestów

W projekcie używamy wyłącznie strategii **Squash and Merge** do łączenia PR'ów z `master`.

### Jak to działa

Wszystkie commity z gałęzi roboczej zostają połączone w **jeden commit** i dodane do `master`. Nazwa tego commita automatycznie przyjmuje **Tytuł PR'a**.

### Dlaczego?

- Zachowujemy czystą, liniową historię w `master`
- Eliminujemy zbędne commity robocze (`wip`, `fix typo`, `temp`)
- Historia pozostaje czytelna i łatwa do przeglądania

### Wymaganie

Tytuł PR musi być w 100% zgodny ze schematem z sekcji **Pull Request - Tytuł**:

[issue-{numer}] :

**Przykład w historii `master`:**
[issue-6] feat: add dark theme support

### Automatyczne zamykanie Issue (Opis PR)

Aby powiązać PR z zadaniem i **automatycznie zamknąć Issue** po scaleniu do `master`, zawsze dodawaj słowo kluczowe w **opisie PR (Description)**:

```text
Closes #<numer_issue>
```

**Przykład opisu PR:**
```text
Closes #6
Added basic structure and configuration files for firmware.
```