# BS — brandová prezentace

Statický web pro GitHub Pages. Bez instalace, buildu a externích služeb. Fotografie, fonty a všechny další podklady jsou součástí repozitáře.

## Nahrání na GitHub

1. Rozbalte balíček `bs-brand-github.zip`.
2. Nahrajte jeho obsah do hlavní složky repozitáře. `index.html` musí být přímo v kořeni, vedle `app.js`, `galleries.js`, `style.css` a složky `assets`.
3. V repozitáři otevřete **Settings → Pages**.
4. Zvolte **Deploy from a branch**, větev **main** a složku **/ (root)**. Uložte.
5. Po dokončení nasazení otevřete adresu uvedenou v GitHub Pages.

Pokud větev pojmenujete jinak, vyberte její název místo `main`. Soubor `.nojekyll` ponechte v kořeni. Web používá relativní cesty a funguje i na adrese projektu, například `uzivatel.github.io/nazev-repozitare/`.

## Místní náhled

Otevřete `index.html` v prohlížeči. Není potřeba připojení k internetu.

## Obsah a ovládání

Původní příběh loga obsahuje 23 kompozic. Ukázky navazují v pořadí: **Fotografie → Barevné světy → Feed → Bannery → Animované bannery → Další fotografie**.

Scroll řídí přechody, carousel, tematické animace a průjezd galerií. Navigace nahoře přechází mezi sekcemi. Tlačítka Zpět a Dál zůstávají dostupná u příběhu loga. Na jeho konci spustí další scroll nebo tlačítko „teď to zajímavější“ průlet do ukázek.

- Barevné světy: BSCOM, BSSHOP, Marketing a Loxone; přepínání scrollem nebo tlačítky.
- Feed: všech 61 fotografií, přehazování devíti pozic, promíchání, výběr kategorie a formátu. Změny feedu se po obnovení stránky neukládají.
- Bannery: 11 kompozic, zvětšení kliknutím, barevné filtry a samostatné animace podle motivu.
- Galerie: všech 61 fotografií ve větších náhledech; kliknutí otevře fotografii samostatně.
- Omezit pohyb: statický průchod. Respektuje se také systémové omezení animací.

Samostatné sekce Copy a Detail a celek byly odstraněny. Reklamní texty zůstávají součástí původních bannerů. Originály ve Figmě nebyly změněny.

## Podklady

Zdrojová Figma: HEsnTsuWGGzKbeNOYu3iQ9 — příběh loga 17:1181, bannery 31:389, fotografie 29:388. Banner „Příšnekšenství“ odpovídá aktuálnímu framu 48:422. Web obsahuje optimalizované kopie fotografií a lokální font Exo 2 včetně licence. Dynamika navazuje na referenci Bagin; obsah a paleta vycházejí z BSCOM.
