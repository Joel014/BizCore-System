/**
 * Definición de niveles de suscripción y sus funcionalidades asociadas.
 * Basado en la segmentación comercial de la Landing Page.
 */

export const PLAN_TIES = {
    BASICO: 'basico',
    ESTANDAR: 'estandar',
    PRO: 'pro'
};

export const PLAN_FEATURES = {
    [PLAN_TIES.BASICO]: [
        'dashboard',
        'clientes',
        'planta',
        'camion',
        'historial',
        'gastos',
        'perfil',
        'config_basica'
    ],
    [PLAN_TIES.ESTANDAR]: [
        'dashboard',
        'clientes',
        'planta',
        'perfil',
        'empleados',
        'camion',   // Control de Camión
        'ruta',     // Rutas de Delivery
        'gastos',
        'asistencia',
        'gestionar_equipo'
    ],
    [PLAN_TIES.PRO]: [
        'dashboard',
        'clientes',
        'planta',
        'perfil',
        'empleados',
        'camion',
        'ruta',
        'gastos',
        'asistencia',
        'reportes',   // Reportes Financieros
        'historial',
        'produccion',
        'inventario',
        'proveedores',
        'gestionar_equipo',
        'all' // Permiso total
    ]
};

/**
 * Función para verificar si un plan tiene acceso a una funcionalidad específica.
 * @param {string} plan - El plan actual del negocio ('basico', 'estandar', 'pro').
 * @param {string} feature - La funcionalidad a verificar.
 * @returns {boolean}
 */
export const hasFeature = (plan, feature) => {
    const currentPlan = plan?.toLowerCase() || PLAN_TIES.BASICO;
    const features = PLAN_FEATURES[currentPlan] || PLAN_FEATURES[PLAN_TIES.BASICO];
    
    // Si el usuario tiene permiso 'all' (dueño), siempre tiene acceso a lo que el plan permite
    if (features.includes('all')) return true;
    
    return features.includes(feature);
};

/**
 * Verifica si una funcionalidad existe en el catálogo de BizCore, 
 * independientemente de si el plan actual la tiene activa.
 * Útil para mostrar candados "Upgrade".
 */
export const isMarketableFeature = (feature) => {
    // Todas las features del plan PRO representan el catálogo completo
    return PLAN_FEATURES[PLAN_TIES.PRO].includes(feature);
};
