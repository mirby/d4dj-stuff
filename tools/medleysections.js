function loadTableData(data) {
    const table = document.getElementById('sortableTable');
    const tbody = table.tBodies[0];
    tbody.innerHTML = ''; // Clear any existing rows

    data.forEach(row => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${row.songName}</td>
            <td>${row[1]}</td>
            <td>${row[2]}</td>
            <td>${row[3]}</td>
            <td>${row.combined}</td>
            <td>${row.section2twice}</td>
            <td>${row.sectionAvg}</td>
        `;
        tbody.appendChild(tr);
    });

    table.dataset.sortedColumn = "";
    table.dataset.sortDir = "";
    showSortArrows(table);
}

// Sort by a column: ascending first, then each click on the same column flips it
function sortTable(columnIndex) {
    const table = document.getElementById('sortableTable');
    const tbody = table.tBodies[0];

    const rows = Array.from(tbody.rows);
    const isNumeric = !isNaN(rows[0].cells[columnIndex].textContent);

    rows.sort((a, b) => {
        const cellA = a.cells[columnIndex].textContent.trim();
        const cellB = b.cells[columnIndex].textContent.trim();
        
        if (isNumeric) {
            return parseFloat(cellA) - parseFloat(cellB);
        } else {
            return cellA.localeCompare(cellB);
        }
    });

    const sameColumn = table.dataset.sortedColumn === String(columnIndex);
    const dir = sameColumn && table.dataset.sortDir === "ascending" ? "descending" : "ascending";
    if (dir === "descending") {
        rows.reverse();
    }
    table.dataset.sortedColumn = columnIndex;
    table.dataset.sortDir = dir;
    showSortArrows(table);

    // Re-append the sorted rows
    rows.forEach(row => tbody.appendChild(row));
}

// Mark the sorted column's header (aria-sort), which the page's CSS shows as ▲ / ▼
function showSortArrows(table) {
    Array.from(table.tHead.rows[0].cells).forEach((th, i) => {
        if (String(i) === table.dataset.sortedColumn) {
            th.setAttribute("aria-sort", table.dataset.sortDir);
        } else {
            th.removeAttribute("aria-sort");
        }
    });
}

function setServer(server) {
    var storage = window.localStorage;
    storage.setItem("server", server);

    if (server === "JP") {
        loadTableData(sectionsJp);
    } else {
        loadTableData(sectionsEn);
    }
}