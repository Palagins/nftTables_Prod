// Global variables
const sampleRowHolder = { value: null };
const dataHolder = { value: '' };
const getSampleRow = () => sampleRowHolder.value;
const setSampleRow = (val) => { sampleRowHolder.value = val; };
const getData = () => dataHolder.value;
const setData = (val) => { dataHolder.value = val; };
const $ = (selector) => document.querySelector(selector);

// Validation
const OCTET = '(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const IP = `(${OCTET}\\.){3}${OCTET}`;
const checkIP = (ip) => new RegExp(`^${IP}(\\/([0-2]?\\d|3[0-2]))?$`).test(ip) || ip === '';
const checkIPRange = (ip) => new RegExp(`^${IP}-${IP}$`).test(ip);
const checkSingleIP = (ip) => new RegExp(`^${IP}$`).test(ip) || ip === '';

const checkMAC = (mac) => /^([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}$/.test(mac) || mac === '';

const validateSourceIP = function () {
    const macInput = this.closest('tr')?.querySelector('.sourceMAC input');
    const isValid = checkIP(this.value) || checkIPRange(this.value);

    if (isValid) {
        this.classList.remove('invalid');
        this.classList.add('valid');
        macInput && (macInput.disabled = !checkSingleIP(this.value));
    } else {
        this.classList.remove('valid');
        this.classList.add('invalid');
        macInput && (macInput.disabled = true);
        macInput && (macInput.value = '');
    }

    generateRules();
};

const validateTargetIP = function () {
    const isValid = checkIP(this.value) || checkIPRange(this.value);
    this.classList.toggle('valid', isValid);
    this.classList.toggle('invalid', !isValid);
    generateRules();
};

const validateSourceMAC = function () {
    const isValid = checkMAC(this.value);
    this.classList.toggle('valid', isValid);
    this.classList.toggle('invalid', !isValid);
    generateRules();
};

const validatePort = function () {
    const row = this.closest('tr');
    const protocol = row.querySelector('.protocol select').value;
    const portValue = this.value.trim();

    if (protocol === 'icmp') {
        this.classList.remove('invalid');
        this.classList.add('valid');
        generateRules();
        return;
    }

    if (portValue === '') {
        this.classList.remove('valid');
        this.classList.add('invalid');
        generateRules();
        return;
    }

    const hasColon = portValue.includes(':');
    const isValid = !hasColon && portValue.split(',').every(part => {
        const m = part.trim().match(/^(\d{1,5})(-(\d{1,5}))?$/);
        if (!m) return false;
        const a = +m[1], b = m[3] ? +m[3] : a;
        return a >= 1 && b <= 65535 && a <= b;
    });

    this.classList.toggle('valid', isValid);
    this.classList.toggle('invalid', !isValid);
    generateRules();
};

const validateComment = function () {
    const isValid = !this.value.includes('"');
    this.classList.toggle('valid', isValid);
    this.classList.toggle('invalid', !isValid);
    generateRules();
};

// Rows
const addRow = () => {
    const tbody = $('table tbody');
    tbody.insertAdjacentHTML('beforeend', `<tr draggable="true">${getSampleRow()}</tr>`);
    addListeners();

    const newRow = $('table tbody tr:last-child');
    if (!newRow) return;

    const selects = [
        newRow.querySelector('.direction select'),
        newRow.querySelector('.protocol select')
    ];
    selects.forEach(select => {
        if (select) select.selectedIndex = 0;
    });

    newRow.querySelector('input')?.focus();
    generateRules();
};

const deleteRow = function () {
    this.closest('tr')?.remove();
    generateRules();
};

// Listeners
const addListeners = () => {
    const lastRow = $('table tbody tr:last-child');
    if (!lastRow) return;

    const deleteButtons = lastRow.querySelectorAll('.delete button');
    deleteButtons.forEach(btn => {
        btn.removeEventListener('click', deleteRow);
        btn.addEventListener('click', deleteRow);
    });

    const handleProtocolChange = () => {
        const portInput = lastRow.querySelector('.ports input');
        if (portInput) validatePort.call(portInput);
        generateRules();
    };

    const protocolSelect = lastRow.querySelector('.protocol select');
    if (protocolSelect) {
        protocolSelect.removeEventListener('change', handleProtocolChange);
        protocolSelect.addEventListener('change', handleProtocolChange);
    }

    const bindListener = (selector, handler) => {
        const el = lastRow.querySelector(selector);
        if (el) {
            el.removeEventListener('change', handler);
            el.removeEventListener('keyup', handler);
            el.addEventListener('change', handler);
            el.addEventListener('keyup', handler);
        }
    };

    bindListener('.sourceIP input', validateSourceIP);
    bindListener('.targetIP input', validateTargetIP);
    bindListener('.sourceMAC input', validateSourceMAC);
    bindListener('.ports input', validatePort);
    bindListener('.comment input', validateComment);

    updateRowVisual(lastRow);
};

const updateRowVisual = (row) => {
    const hasInvalid = row.querySelectorAll('.invalid').length > 0;
    row.classList.toggle('invalid-row', hasInvalid);
};

// Hotkey
const handleHotkey = (event) => {
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        addRow();
    }
};

// File download
const saveToFile = () => {
    generateRules();

    const file = new Blob([getData()], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(file);

    link.href = url;
    link.download = 'firewall.nft';

    document.body.append(link);
    link.click();

    setTimeout(() => {
        link.remove();
        URL.revokeObjectURL(url);
    }, 0);
};

// Rules
const generateRuleForRow = (row) => {
    const direction = row.querySelector('.direction select').value;
    const protocol = row.querySelector('.protocol select').value;
    const sourceIP = row.querySelector('.sourceIP input');
    const sourceMAC = row.querySelector('.sourceMAC input');
    const targetIP = row.querySelector('.targetIP input');
    const ports = row.querySelector('.ports input');
    const comment = row.querySelector('.comment input');
    const portValue = ports.value.trim();
    const hasInvalidPortSeparator = protocol !== 'icmp' && portValue.includes(':');
    const isIPValid = sourceIP.classList.contains('valid') && targetIP.classList.contains('valid');
    const isPortValid = protocol === 'icmp' || (portValue !== '' && ports.classList.contains('valid'));
    const isCommentValid = comment.classList.contains('valid');

    if (!isIPValid || !isPortValid || !isCommentValid || hasInvalidPortSeparator) {
        updateRowVisual(row);
        return null;
    }

    updateRowVisual(row);

    let rule = '';

    if (comment.value.trim()) {
        rule += `        # ${comment.value.trim()}\n`;
    }
    rule += '        ';

    if (sourceMAC?.value.trim() && !sourceMAC.disabled) {
        rule += `ether saddr ${sourceMAC.value.trim()} `;
    }

    if (sourceIP.value.trim()) {
        rule += `ip saddr ${sourceIP.value.trim()} `;
    }

    if (targetIP.value.trim()) {
        rule += `ip daddr ${targetIP.value.trim()} `;
    }

    if (protocol === 'icmp') {
        rule += 'icmp type echo-request icmp code 0 ';
    } else if (portValue) {
        rule += `${protocol} `;

        if (portValue.includes(',')) {
            const portSet = portValue.split(',')
                .map(p => p.trim())
                .filter(p => p !== '')
                .join(', ');
            rule += `dport { ${portSet} } `;
        }
        else {
            rule += `dport ${portValue} `;
        }
    }

    rule += 'ct state new counter accept';

    return { direction, rule };
};

const generateRules = () => {
    const rows = document.querySelectorAll('table tbody tr:not(:first-child)');
    const grouped = { input: [], forward: [], output: [] };
    let invalidCount = 0;

    rows.forEach(row => {
        const result = generateRuleForRow(row);
        if (!result) {
            invalidCount++;
            return;
        }
        grouped[result.direction].push(result.rule);
    });

    const displayMap = [
        ['input', 'rulesInput'],
        ['forward', 'rulesForward'],
        ['output', 'rulesOutput']
    ];

    displayMap.forEach(([direction, elementId]) => {
        const element = document.getElementById(elementId);
        if (element) {
            element.textContent = grouped[direction].length
                ? grouped[direction].join('\n') + '\n'
                : '';
        }
    });

    const preIds = [
        'preRulesInput', 'rulesInput',
        'preRulesForward', 'rulesForward',
        'preRulesOutput', 'rulesOutput',
        'endRules'
    ];

    const scriptContent = preIds
        .map(id => document.getElementById(id)?.textContent ?? '')
        .join('')
        .replace(/^\n+/, '');

    setData(scriptContent);
};

// Initalisation
const init = () => {
    const tbodyLastRow = $('table tbody tr:last-child');
    if (tbodyLastRow) {
        setSampleRow(tbodyLastRow.innerHTML);
    }

    const addButton = document.getElementById('add');
    const saveButton = document.getElementById('save');

    addButton?.addEventListener('click', addRow);
    saveButton?.addEventListener('click', saveToFile);

    document.body.addEventListener('keydown', handleHotkey);
    addListeners();

    generateRules();
};

document.addEventListener('DOMContentLoaded', init);