# Fortnite Return Tracker 1.1

Responsywna strona/PWA z katalogiem kosmetyków, listą obserwowanych, historią wykrytych powrotów i Web Push.

## Ważne
To paczka projektu, nie gotowa aplikacja opublikowana w internecie. Żeby działały powiadomienia, serwer musi być stale uruchomiony na hostingu z HTTPS. Nie wystarczy rozpakować ZIP-a na telefonie.

## Wymagania
- Komputer do pierwszego uruchomienia (Windows/macOS/Linux).
- Node.js 18 lub nowszy.
- Hosting obsługujący Node.js i stały proces (serwer nie może zasypiać).
- HTTPS dla strony i powiadomień push.

## Uruchomienie na komputerze (Windows)
1. Zainstaluj Node.js LTS z https://nodejs.org/.
2. Rozpakuj ZIP do folderu.
3. Otwórz folder `fortnite-return-tracker`.
4. W pasku adresu Eksploratora wpisz `cmd` i naciśnij Enter.
5. Wpisz `npm install` i poczekaj.
6. Skopiuj `.env.example` jako `.env`.
7. Wygeneruj klucze push poleceniem: `npx web-push generate-vapid-keys`.
8. Wklej klucz publiczny do `VAPID_PUBLIC_KEY`, prywatny do `VAPID_PRIVATE_KEY`. Wpisz swój adres e-mail w `VAPID_SUBJECT`.
9. Uruchom `npm start`.
10. Otwórz `http://localhost:3000` na komputerze.

Lokalny adres działa tylko na komputerze i nie zapewnia niezawodnych powiadomień, gdy komputer jest wyłączony.

## Publikacja online
Wdróż cały folder na hostingu Node.js z HTTPS i trwałym dyskiem. Ustaw w panelu hostingu zmienne środowiskowe z `.env` (nie wrzucaj prywatnego klucza do publicznego repozytorium). Ustaw komendę startową `npm start`. Serwer ma działać cały czas, bez automatycznego usypiania. Po wdrożeniu otwórz otrzymany adres HTTPS w Chrome na Androidzie.

## Android
1. Otwórz wdrożony adres HTTPS w Chrome.
2. Włącz powiadomienia przyciskiem „Włącz powiadomienia” i zezwól Chrome na alerty.
3. Z menu Chrome wybierz „Zainstaluj aplikację” lub „Dodaj do ekranu głównego”.
4. Dodaj przedmioty do obserwowanych.

## Harmonogram
Serwer sprawdza sklep codziennie o 01:05 w strefie `Europe/Warsaw`. Zmiana czasu letniego/zimowego jest uwzględniana przez strefę czasową. Przy uruchomieniu wykonywany jest też odczyt inicjalizujący/uzupełniający dane.

## Historia
Historia jest zbierana od uruchomienia trackera; nie ma gwarancji odtworzenia dawnych dat. Liczba powrotów obejmuje tylko powroty wykryte przez kolejne dzienne sprawdzenia. Domyślny próg alertu o długiej nieobecności to 180 dni; zmienisz go przez `LONG_ABSENCE_DAYS`.

## Uwaga techniczna
- Jeśli serwer jest wyłączony o 01:05, sprawdzenie nie nastąpi, dopóki proces nie wróci. Uruchomienie wykonuje odczyt, ale może nie odtworzyć pominiętych rotacji.
- Lista i subskrypcje są przechowywane w plikach JSON. To prototyp dla małej liczby użytkowników, nie produkcyjna usługa wieloużytkownikowa.
- Fortnite-API jest zewnętrznym źródłem danych i może zmieniać dostępność lub format.
- Projekt nie jest powiązany z Epic Games.
