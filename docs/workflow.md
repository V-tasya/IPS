## Typy gałęzi (przedrostki):
* **feature** – nowa funkcjonalność lub nowa opcja w aplikacji
* **bugfix** – naprawa błędu lub usterki w kodzie
* **refactor** – zmiana struktury lub jakości kodu bez zmiany jego działania
* **docs** – aktualizacja lub dodanie dokumentacji
* **test** – dodanie nowych testów lub zmiana istniejących
* **ci** – zmiany w konfiguracji automatyzacji, wdrożeń lub procesów CI/CD

## Tworzenie nowej gałęzi

Aby rozpocząć pracę nad nowym zadaniem, należy utworzyć nową gałąź z aktualnej wersji gałęzi master według następującego schematu:

`{feature,bugfix,refactor,docs,test,ci}/issue-{numer_zadania}-{krótki_opis_zmian}`

Przykład: `feature/issue-6-add-dark-theme`

Do utworzenia nowej gałęzi z gałęzi master służą następujące polecenia:
```bash
git checkout master
git pull
git checkout -b {nazwa_twojej_gałęzi}
```

## Aktualizacja gałęzi (Rebase)

Jeśli w gałęzi master pojawiły się nowe commity, należy wykonać rebase względem master, aby zaktualizować swoją gałąź roboczą.

Przed wykonaniem tych operacji zdecydowanie zaleca się zatwierdzenie (commit) wszystkich wprowadzonych zmian.

```bash
git checkout master
git pull
git checkout {nazwa_twojej_gałęzi}
git rebase master
```

Rozwiąż konflikty (mogą one wystąpić, jeśli od momentu rozgałęzienia wprowadzono zmiany w tym samym pliku i miejscu zarówno w gałęzi master, jak i w Twojej gałęzi).

Po udanym rebase zaleca się zaktualizowanie zdalnej gałęzi:
``` bash
git push origin {nazwa_twojej_gałęzi} --force-with-lease
```
## Format wiadomości commitów (Conventional Commits)

Wiadomość commitu powinna być jasna, zwięzła i opisywać cel wprowadzonych zmian według schematu:

`<typ>: <krótki opis zmian>`

**Główne typy commitów:**
* **feat** – dodanie nowej funkcjonalności
* **fix** – naprawa błędu
* **refactor** – zmiana kodu bez zmiany jego działania ani naprawy błędów
* **docs** – zmiana w dokumentacji
* **style** – formatowanie kodu (spacje, średniki, brak zmian w logice)
* **test** – dodanie lub zmiana testów
* **chore** – aktualizacja zależności, zmiana konfiguracji projektu

**Przykłady poprawnych commitów:**
```bash
git commit -m "feat: add dark theme toggle button"
git commit -m "fix: resolve login form validation error"
git commit -m "docs: update API setup instructions"
```

## Tytuł Pull Requesta (PR)

Tytuł PR powinien być czytelny, jednoznaczny i ułatwiać kod zabranym osobie przeglądającej (Code Reviewer) szybkie zrozumienie kontekstu. Zazwyczaj łączy on numer zadania z typem zmiany.

**Schemat:**
`[issue-{numer_zadania}] <typ>: <krótki opis w języku angielskim>`

**Typy zmian:**
* **feat** – nowa funkcjonalność
* **fix** – naprawa błędu
* **refactor** – refaktoryzacja kodu
* **docs** – zmiana w dokumentacji
* **test** – dodanie/modyfikacja testów
* **ci / chore** – konfiguracja środowiska, budowanie, zależności

**Przykłady poprawnych tytułów PR:**
* `[issue-6] feat: add dark theme support`
* `[issue-12] fix: correct price calculation on checkout page`
* `[issue-45] refactor: simplify user authentication service`

**Dobre praktyki:**
* Rozpoczynaj opis małą literą i nie stawiaj kropki na końcu.
* Używaj trybu rozkazującego (np. `add` zamiast `added` / `adding`).
* Zadbaj o to, aby tytuł krótko podsumowywał **co** i **po co** zostało zrobione.


## Scalanie Pull Requestów (Squash Merge)

W naszym projekcie do scalania Pull Requestów z gałęzią `master` wykorzystujemy wyłącznie strategię **Squash and Merge**. 

### Jak to działa?
Wszystkie commity z Twojej gałęzi roboczej zostaną połączone w **jeden pojedynczy commit** i dodane do gałęzi `master`. 

* **Nazwa końcowego commita:** Podczas wykonywania Squash Merge, nazwa scalonego commita w gałęzi `master` automatycznie przyjmuje **Tytuł Twojego Pull Requesta**.
* **Dlaczego tak robimy?** Pozwala to utrzymać czystą, czytelną i liniową historię w gałęzi `master`, eliminując zbędne commity robocze (np. *wip*, *fix typo*, *temp*).

### Wymagania dotyczące nazwy końcowego commita / PR:
Upewnij się, że tytuł PR (a tym samym nazwa końcowego commita) jest w 100% zgodny ze schematem z sekcji **Tytuł Pull Requesta (PR)**:

`[issue-{numer_zadania}] <typ>: <krótki opis w języku angielskim>`

**Przykład rezultatu w historii mastera:**
`[issue-6] feat: add dark theme support`