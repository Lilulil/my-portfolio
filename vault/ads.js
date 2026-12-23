/* ============================================================
   Iklan KomikVault — Adsterra (unit atas nama komikvault.my.id).

   aktif : true -> iklan tampil buat pengunjung non-VIP
   slot  : tiap slot berisi { w, h, html } -> dirender dalam iframe srcdoc
           (supaya script iklan yang pakai document.write jalan normal)
           atau string biasa (native banner, ditempel langsung ke DOM).
   popunder / social : script global, dimuat sekali per halaman.
   Pemilik Vault Pass aktif otomatis bebas iklan.
   ============================================================ */
(function(){
  const hp = () => window.innerWidth < 720;

  const b728 = `<script>
  atOptions = {'key':'ba17902494663b26a5b2af47e483ea0f','format':'iframe','height':90,'width':728,'params':{}};
</script>
<script data-cfasync="false" src="https://bauval.org/22/ba17902494663b26a5b2af47e483ea0f"></script>`;

  const b320 = `<script>
  atOptions = {'key':'10b4e1927e4ccb1c0cdab4f168eee105','format':'iframe','height':50,'width':320,'params':{}};
</script>
<script data-cfasync="false" src="https://bauval.org/22/10b4e1927e4ccb1c0cdab4f168eee105"></script>`;

  const b300 = `<script>
  atOptions = {'key':'31b284935e798b75923280f15fb314c7','format':'iframe','height':250,'width':300,'params':{}};
</script>
<script data-cfasync="false" src="https://bauval.org/22/31b284935e798b75923280f15fb314c7"></script>`;

  const native = `<script async fetchpriority="high" data-cfasync="false" src="https://bauval.org/21/167352bb84ec442cbeb8a2f11b2a3dae"></script>
<div id="container-167352bb84ec442cbeb8a2f11b2a3dae"></div>`;

  const respon = (besar, kecil) => ({ w: () => hp() ? 320 : 728, h: () => hp() ? 50 : 90, html: () => hp() ? kecil : besar });

  window.ADS = {
    aktif: true,
    placeholder: false,
    popunder: `<script data-cfasync="false" src="https://abscloud.org/1/bd9f88ddf31e01d630e0d0712be56b85"></script>`,
    social: `<script data-cfasync="false" src="https://bauval.org/14/954e6dcce63ce9b3b8ccdc2f4e4798bf"></script>`,
    slot: {
      home: respon(b728, b320),
      browse: respon(b728, b320),
      detail: { w: 300, h: 250, html: () => b300 },
      reader: { w: 300, h: 250, html: () => b300 },
      native: native
    }
  };
})();
