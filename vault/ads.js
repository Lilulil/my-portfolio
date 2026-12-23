/* ============================================================
   Konfigurasi iklan KomikVault — edit di sini tanpa ubah app.js.

   aktif       : true  -> tampilkan slot iklan untuk pengunjung non-VIP
   placeholder : true  -> kalau slot kosong, tampil kotak abu-abu
                          penanda tata letak (matikan di produksi)
   slot        : tempel HTML/script iklan dari ad network.
                 Nama slot: home, browse, detail, reader
   Pemilik Vault Pass aktif otomatis bebas iklan.
   ============================================================ */
window.ADS = {
  aktif: true,
  placeholder: false,
  slot: {
    home: '',
    browse: '',
    detail: '',
    reader: ''
  }
};
