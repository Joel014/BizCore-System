export const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-DO', {
        style: 'currency',
        currency: 'DOP'
    }).format(amount);
};

export const formatDate = (date) => {
    if (!date) return '';
    let d = date;
    if (d && typeof d === 'object' && d.toMillis) d = d.toMillis();
    else if (d && typeof d === 'object' && d.seconds) d = d.seconds * 1000;

    return new Date(d).toLocaleDateString('es-ES', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
};

export const formatTime = (date) => {
    if (!date) return '';
    let d = date;
    if (d && typeof d === 'object' && d.toMillis) d = d.toMillis();
    else if (d && typeof d === 'object' && d.seconds) d = d.seconds * 1000;

    return new Date(d).toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit'
    });
};

export const sanitizePhone = (phone) => {
    if (!phone) return null;
    let clean = phone.toString().replace(/\D/g, '');
    if (clean.length === 10 && clean.startsWith('8')) {
        clean = '1' + clean;
    }
    return clean;
};

