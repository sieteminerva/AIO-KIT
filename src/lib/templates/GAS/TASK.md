## Buat implementasi untu aio new gas:

- referensi folder structure dan build pipeline
  ```bash
    C:\@Data\@Projects\Web Developments\@aio\AIO-GAS-TEMPLATE
  ```
- nanti ada dialog options
  - apa tulisan format bahasa nya typescript atau javascript
  - apa pakai library AIO-GAS-CMS kalau iya tambahkan

    ```json
    {
      "libraries": [
        {
          "userSymbol": "CRM",
          "version": "0",
          "libraryId": "1xrm2B2lZ6rl4ip-CzT2cHn8S71EEavDEuUekeLGiPl3s-wM4mNafekFQ",
          "developmentMode": true
        }
      ]
    }
    ```

    dan langsung siapkan template function initialize nya seperti

  ```bash
    C:\@Data\@Projects\Web Developments\@aio\AIO-GAS-TEMPLATE\src-consumer\Code.js
  ```

  - apa mau sekalian terintegrasi dengan AIO-WARNA? kalau ya langsung jalankan mekanismenya (harus dibuat juga script autoconfigure nya, agar langsung terintegrasi sesuai detail projeknya, minimal mandatorynya kalau ini apps script project)
  - pakai server/client atau server saja
  - pakai @aio-ui atau tidak server/client nya.

- setelah semua dijalankan terakhir `npm install`

## Catatan Lain

- build pipeline `src\lib\templates\GAS\.tools` itu baru dirancang untuk `src-client` yang menjadi `src-server/client` belum ada opsi untuk menjadi apps client mandiri (host terpisah).
  itu tolong dibuatkan saja nanti mekanisme optionalnya yang bisa dibaca compiler melalui `src\lib\templates\GAS\build.config.json`
  seperti `client.standalone = true`
