/* Shared JS for admin, view and all-timetables pages.
   Uses localStorage only.
   Keys:
     - tempEntries (array) : current admin preview entries
     - timetableData (object) : last submitted timetable (for view.html)
     - allTimetables (array) : all saved timetables
*/

(function(){
  
  function $id(id){return document.getElementById(id)}
  function nowString(){ const d=new Date(); return d.toISOString().replace('T',' ').slice(0,19) }

  
  function getTempEntries(){ return JSON.parse(localStorage.getItem('tempEntries')||'[]') }
  function setTempEntries(arr){ localStorage.setItem('tempEntries', JSON.stringify(arr)) }
  function getAllTimetables(){ return JSON.parse(localStorage.getItem('allTimetables')||'[]') }
  function setAllTimetables(arr){ localStorage.setItem('allTimetables', JSON.stringify(arr)) }
  function setLastTimetable(obj){ localStorage.setItem('timetableData', JSON.stringify(obj)) }
  function getLastTimetable(){ return JSON.parse(localStorage.getItem('timetableData')||'null') }

  
  if (document.querySelector('body') && window.location.pathname.endsWith('admin.html')) {
   
    const dept = $id('dept'), year = $id('year'), semester = $id('semester'),
          day = $id('day'), subjectName = $id('subjectName'), subjectCode = $id('subjectCode'),
          facultyName = $id('facultyName'), startTime = $id('startTime'), endTime = $id('endTime'),
          room = $id('room'), addBtn = $id('addBtn'), saveBtn = $id('saveBtn'),
          clearBtn = $id('clearBtn'), previewArea = $id('previewArea'),
          exportCsvBtn = $id('exportCsvBtn');

    let editIndex = -1;

    function renderPreview(){
      const items = getTempEntries();
      if (items.length === 0) { previewArea.innerHTML = '<p>No entries yet.</p>'; return }
      let html = `<table><thead><tr>
        <th>#</th><th>Day</th><th>Time</th><th>Subject</th><th>Code</th><th>Faculty</th><th>Room</th><th>Actions</th>
      </tr></thead><tbody>`;
      html += items.map((e,i)=>`<tr>
        <td>${i+1}</td>
        <td>${e.day}</td>
        <td>${e.startTime} - ${e.endTime}</td>
        <td>${e.subjectName}</td>
        <td>${e.subjectCode||''}</td>
        <td>${e.facultyName||''}</td>
        <td>${e.room||''}</td>
        <td>
          <button data-edit="${i}" class="row-btn">✏️ Edit</button>
          <button data-delete="${i}" class="row-btn">🗑️ Delete</button>
        </td>
      </tr>`).join('');
      html += `</tbody></table>`;
      previewArea.innerHTML = html;

      
      previewArea.querySelectorAll('button[data-delete]').forEach(btn=>{
        btn.onclick = ()=> {
          const idx = Number(btn.getAttribute('data-delete'));
          const arr = getTempEntries();
          arr.splice(idx,1);
          setTempEntries(arr);
          renderPreview();
        }
      });
      previewArea.querySelectorAll('button[data-edit]').forEach(btn=>{
        btn.onclick = ()=> {
          const idx = Number(btn.getAttribute('data-edit'));
          const arr = getTempEntries();
          const e = arr[idx];
          
          day.value = e.day; subjectName.value = e.subjectName; subjectCode.value = e.subjectCode;
          facultyName.value = e.facultyName; startTime.value = e.startTime; endTime.value = e.endTime;
          room.value = e.room;
          editIndex = idx;
          
          arr.splice(idx,1);
          setTempEntries(arr);
          renderPreview();
        }
      });
    }

    function validateEntry(newEntry, existingEntries){
      
      if (!dept.value || !year.value || !semester.value) { alert('Please select Dept, Year & Semester first.'); return false }
      if (!newEntry.day || !newEntry.subjectName || !newEntry.startTime || !newEntry.endTime) { alert('Please fill Day, Subject, Start & End time.'); return false }
      if (newEntry.startTime >= newEntry.endTime) { alert('Start time must be before End time.'); return false }

      
      for (const e of existingEntries) {
        if (e.day !== newEntry.day) continue;
        
        if (!(newEntry.endTime <= e.startTime || newEntry.startTime >= e.endTime)) {
          alert(`Overlap detected with ${e.subjectName} (${e.startTime} - ${e.endTime}) on ${e.day}`);
          return false;
        }
      }
      return true;
    }

    addBtn.onclick = ()=>{
      const entry = {
        day: day.value,
        subjectName: subjectName.value.trim(),
        subjectCode: subjectCode.value.trim(),
        facultyName: facultyName.value.trim(),
        startTime: startTime.value,
        endTime: endTime.value,
        room: room.value.trim()
      };
      const arr = getTempEntries();
      if (!validateEntry(entry, arr)) return;
      arr.push(entry);
      setTempEntries(arr);
      
      day.value=''; subjectName.value=''; subjectCode.value=''; facultyName.value=''; startTime.value=''; endTime.value=''; room.value='';
      editIndex = -1;
      renderPreview();
    }

    clearBtn.onclick = ()=>{
      if (!confirm('Clear all preview entries?')) return;
      setTempEntries([]);
      renderPreview();
    }

    
    saveBtn.onclick = ()=>{
      const arr = getTempEntries();
      if (arr.length === 0){ alert('Add at least one entry before submitting.'); return }
      if (!dept.value || !year.value || !semester.value) { alert('Please fill Dept, Year and Semester.'); return }

      const id = `${dept.value}_${year.value}_${semester.value}_${Date.now()}`;
      const timetable = {
        id,
        department: dept.value,
        year: year.value,
        semester: semester.value,
        entries: arr,
        timestamp: nowString()
      };
      const all = getAllTimetables();
      all.push(timetable);
      setAllTimetables(all);
      setLastTimetable(timetable);
      
      setTempEntries([]);
      alert('✅ Timetable submitted and saved locally.');
      
      window.location.href = 'view.html';
    }

    
    exportCsvBtn.onclick = ()=>{
      const arr = getTempEntries();
      if (!arr.length){ alert('No preview entries to export.'); return }
      downloadCsvFromEntries(arr, `${(dept.value||'timetable').replace(/\s+/g,'_')}_preview.csv`);
    }

    
    renderPreview();
  }

  
  if (document.querySelector('body') && window.location.pathname.endsWith('view.html')) {
    const metaArea = $id('metaArea'), timetableArea = $id('timetableArea'),
          printBtn = $id('printBtn'), downloadCsvBtn = $id('downloadCsvBtn'),
          backBtn = $id('backBtn'), viewAllBtn = $id('viewAllBtn');

    function displayTimetable(t) {
      if (!t){ metaArea.innerHTML = '<p>No timetable found. Use Admin to submit one.</p>'; timetableArea.innerHTML=''; return }
      metaArea.innerHTML = `<strong>${t.department} — Year ${t.year} — Sem ${t.semester}</strong><div class="note">Saved: ${t.timestamp}</div>`;
      
      const byDay = {};
      t.entries.forEach(e=>{
        if (!byDay[e.day]) byDay[e.day] = [];
        byDay[e.day].push(e);
      });
      let html = `<table><thead><tr><th>Day</th><th>Time</th><th>Subject</th><th>Code</th><th>Faculty</th><th>Room</th></tr></thead><tbody>`;
      const daysOrder = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
      daysOrder.forEach(d=>{
        const list = byDay[d] || [];
        list.sort((a,b)=> a.startTime.localeCompare(b.startTime));
        if (list.length===0) return;
        list.forEach((e,i)=>{
          html += `<tr><td>${d}</td><td>${e.startTime} - ${e.endTime}</td><td>${e.subjectName}</td><td>${e.subjectCode||''}</td><td>${e.facultyName||''}</td><td>${e.room||''}</td></tr>`;
        })
      })
      html += '</tbody></table>';
      timetableArea.innerHTML = html;
    }

    const last = getLastTimetable();
    displayTimetable(last);

    printBtn.onclick = ()=>{
      
      window.print();
    }
    downloadCsvBtn.onclick = ()=>{
      const t = getLastTimetable();
      if (!t) { alert('No timetable to download.'); return }
      downloadCsvFromTimetable(t, `${t.department}_${t.year}_Sem${t.semester}.csv`);
    }
    backBtn.onclick = ()=> window.location.href = 'admin.html';
    viewAllBtn.onclick = ()=> window.location.href = 'all-timetables.html';
  }

  
  if (document.querySelector('body') && window.location.pathname.endsWith('all-timetables.html')) {
    const allList = $id('allList');

    function renderAll(){
      const all = getAllTimetables();
      if (!all.length){ allList.innerHTML = '<p>No timetables saved yet.</p>'; return }
      let html = `<table><thead><tr><th>#</th><th>Department</th><th>Year</th><th>Sem</th><th>Entries</th><th>Last Modified</th><th>Actions</th></tr></thead><tbody>`;
      all.forEach((t,i)=>{
        html += `<tr>
          <td>${i+1}</td>
          <td>${t.department}</td>
          <td>${t.year}</td>
          <td>${t.semester}</td>
          <td>${t.entries.length}</td>
          <td>${t.timestamp}</td>
          <td>
            <button data-view="${t.id}" class="small">🔍 View</button>
            <button data-delete="${t.id}" class="small danger">🗑️ Delete</button>
          </td>
        </tr>`
      });
      html += '</tbody></table>';
      allList.innerHTML = html;

      allList.querySelectorAll('button[data-view]').forEach(b=>{
        b.onclick = ()=> {
          const id = b.getAttribute('data-view');
          const all = getAllTimetables();
          const t = all.find(x=>x.id===id);
          if (!t) return alert('Not found.');
          
          setLastTimetable(t);
          window.location.href = 'view.html';
        }
      });

      allList.querySelectorAll('button[data-delete]').forEach(b=>{
        b.onclick = ()=> {
          if (!confirm('Delete this saved timetable?')) return;
          const id = b.getAttribute('data-delete');
          const all = getAllTimetables().filter(x=>x.id!==id);
          setAllTimetables(all);
          renderAll();
        }
      });
    }

    renderAll();
  }

  
  function downloadCsvFromEntries(entries, filename='timetable.csv'){
    
    const header = ['Day','Start','End','Subject','Code','Faculty','Room'];
    const rows = entries.map(e=>[e.day,e.startTime,e.endTime,escapeCsv(e.subjectName),escapeCsv(e.subjectCode),escapeCsv(e.facultyName),escapeCsv(e.room)]);
    downloadCsv([header, ...rows], filename);
  }
  function downloadCsvFromTimetable(timetable, filename='timetable.csv'){
    const header = ['Department','Year','Semester','Day','Start','End','Subject','Code','Faculty','Room'];
    const rows = [];
    timetable.entries.forEach(e=>{
      rows.push([timetable.department,timetable.year,timetable.semester,e.day,e.startTime,e.endTime,escapeCsv(e.subjectName),escapeCsv(e.subjectCode),escapeCsv(e.facultyName),escapeCsv(e.room)]);
    });
    downloadCsv([header, ...rows], filename);
  }
  function escapeCsv(s){
    if (!s) return '';
    const out = String(s).replace(/"/g,'""');
    return out;
  }
  function downloadCsv(rows, filename){
    const lines = rows.map(r => r.map(c => {
      
      const val = (c===null||c===undefined)?'':String(c);
      if (val.search(/("|,|\n)/g) >= 0) return `"${val.replace(/"/g,'""')}"`;
      return val;
    }).join(','));
    const csv = lines.join('\n');
    const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.style.display='none';
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }

  
})();
