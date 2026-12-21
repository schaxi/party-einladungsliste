// Excel-Export mit SheetJS und Teilen (Android-Teilen-Menü → OneDrive).
const Export = (() => {
  const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

  function fileName() {
    const d = new Date();
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return `Party-Einladungsliste_${iso}.xlsx`;
  }

  function sheet(list) {
    const rows = [['Name', 'Telefon', 'E-Mail']];
    for (const c of list) rows.push([c.name, c.tel.join(', '), c.email.join(', ')]);
    const ws = XLSX.utils.aoa_to_sheet(rows);
    const width = i => Math.min(60, Math.max(10, ...rows.map(r => String(r[i] || '').length)) + 2);
    ws['!cols'] = [{ wch: width(0) }, { wch: width(1) }, { wch: width(2) }];
    ws['!autofilter'] = { ref: `A1:C${rows.length}` };
    return ws;
  }

  function build(yes, no) {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet(yes), 'Eingeladen');
    XLSX.utils.book_append_sheet(wb, sheet(no), 'Nicht eingeladen');
    const data = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    return new File([data], fileName(), { type: MIME });
  }

  function download(file) {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  // Gibt 'shared' | 'downloaded' | 'cancelled' zurück
  async function share(file) {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: file.name });
        return 'shared';
      } catch (e) {
        if (e.name === 'AbortError') return 'cancelled';
      }
    }
    download(file);
    return 'downloaded';
  }

  return { build, share, download };
})();
