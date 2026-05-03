import React, { createContext, useState, useEffect, useContext } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, signInWithPopup, signInWithRedirect, getRedirectResult } from 'firebase/auth';
import { app, db, auth, googleProvider } from '../services/firebase';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { PLAN_TIES, hasFeature, isMarketableFeature } from '../constants/plans';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const [currentUser, setCurrentUser] = useState(null);
    const [userMetadata, setUserMetadata] = useState(null);
    const [businessId, setBusinessId] = useState(null);
    const [businessPlan, setBusinessPlan] = useState(PLAN_TIES.BASICO);
    const [simulatedPlan, setSimulatedPlan] = useState(null); // 'basico', 'estandar', 'pro' or null
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let unsubscribeMetadata = () => {};
        let unsubscribeBusiness = () => {};

        const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
            setCurrentUser(user);
            
            // Check for redirect result on start
            getRedirectResult(auth).catch(err => console.error("Redirect Error:", err));
            
            // Failsafe: Ensure loading is never infinite
            const failsafeTimeout = setTimeout(() => {
                setLoading(false);
            }, 6000);

            if (user) {
                const userEmailNormalized = user.email.toLowerCase().trim();
                const userDocRef = doc(db, "usuarios", userEmailNormalized);
                
                unsubscribeMetadata = onSnapshot(userDocRef, (docSnap) => {
                    if (docSnap.exists()) {
                        const userData = docSnap.data();
                        setUserMetadata(prev => ({ ...prev, ...userData }));
                        
                        const bId = userData.businessId;
                        if (bId) {
                            setBusinessId(bId);
                            const businessDocRef = doc(db, "negocios", bId);
                            
                            unsubscribeBusiness = onSnapshot(businessDocRef, async (bSnap) => {
                                if (bSnap.exists()) {
                                    const bData = bSnap.data();
                                    setBusinessPlan(bData.config?.plan || PLAN_TIES.BASICO);
                                    
                                    let status = bData.status || 'trial';
                                    const endsAt = bData.trialEndsAt || null;
                                    const nextBillingDate = bData.nextBillingDate || null;
                                    
                                    let isExpired = false;
                                    let shouldAutoSuspend = false;
                                    let daysLeft = 0;

                                    if (endsAt) {
                                        const diff = endsAt - Date.now();
                                        daysLeft = Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
                                    }

                                    if (status === 'trial') {
                                        if (endsAt && Date.now() > endsAt) {
                                            isExpired = true;
                                            shouldAutoSuspend = true;
                                        }
                                    } else if (status === 'active') {
                                        if (nextBillingDate && Date.now() > nextBillingDate) {
                                            isExpired = true;
                                            shouldAutoSuspend = true;
                                        }
                                    } else if (status === 'suspended') {
                                        isExpired = true;
                                    }

                                    if (shouldAutoSuspend && bData.status !== 'suspended') {
                                        status = 'suspended';
                                        try {
                                            await updateDoc(businessDocRef, { status: 'suspended' });
                                        } catch (err) { console.error("Auto-suspend failed:", err); }
                                    }

                                    setUserMetadata(prev => ({ 
                                        ...prev, 
                                        businessStatus: status,
                                        trialEndsAt: endsAt,
                                        trialDaysLeft: daysLeft,
                                        nextBillingDate: nextBillingDate,
                                        isTrialExpired: isExpired,
                                        businessId: bId
                                    }));
                                }
                                clearTimeout(failsafeTimeout);
                                setLoading(false);
                            }, (err) => {
                                console.error("Business snapshot error:", err);
                                clearTimeout(failsafeTimeout);
                                setLoading(false);
                            });
                        } else {
                            clearTimeout(failsafeTimeout);
                            setLoading(false);
                        }
                    } else {
                        // FALLBACK: Wait for new register
                        const masterEmails = ['joelrsanchez.14@gmail.com'];
                        if (masterEmails.includes(user.email.toLowerCase())) {
                            setUserMetadata({ role: 'superadmin', permissions: ['all'] });
                            setBusinessId('default');
                            setBusinessPlan(PLAN_TIES.PRO);
                        } else if (user.email.toLowerCase() === 'admin@awa.com') {
                            // admin@awa.com es un Owner regular, no SuperAdmin
                            setUserMetadata({ role: 'owner', permissions: ['all'], businessId: 'admin' });
                            setBusinessId('admin');
                            setBusinessPlan(PLAN_TIES.PRO);
                        }
                        clearTimeout(failsafeTimeout);
                        setLoading(false);
                    }
                }, (error) => {
                    console.error("Metadata snapshot error:", error);
                    clearTimeout(failsafeTimeout);
                    setLoading(false);
                });
            } else {
                setUserMetadata(null);
                setBusinessId(null);
                setBusinessPlan(PLAN_TIES.BASICO);
                setSimulatedPlan(null);
                unsubscribeMetadata();
                unsubscribeBusiness();
                clearTimeout(failsafeTimeout);
                setLoading(false);
            }
        });

        return () => {
            unsubscribeAuth();
            unsubscribeMetadata();
            unsubscribeBusiness();
        };
    }, []);

    const login = (email, password) => {
        return signInWithEmailAndPassword(auth, email, password);
    };

    const loginWithGoogle = () => {
        return signInWithRedirect(auth, googleProvider);
    };

    const logout = () => {
        return signOut(auth);
    };

    const isMasterAdmin = currentUser?.email?.toLowerCase() === 'joelrsanchez.14@gmail.com';
    
    // isSuperAdmin permite el acceso a la ruta /superadmin (Panel SaaS o Multi-Planta)
    const isSuperAdmin = userMetadata?.role === 'superadmin' || 
                         isMasterAdmin || 
                         (userMetadata?.role === 'owner' && businessPlan === 'pro');

    const value = {
        currentUser,
        userMetadata,
        businessId,
        businessPlan,
        simulatedPlan,
        setSimulatedPlan,
        login,
        loginWithGoogle,
        logout,
        isSuperAdmin,
        isMasterAdmin,
        auth,
        emailVerified: !!currentUser?.emailVerified,
        isAdmin: isSuperAdmin || userMetadata?.role === 'admin' || userMetadata?.role === 'owner',
        businessStatus: userMetadata?.businessStatus || 'trial',
        hasPermission: (feature) => {
            // If superadmin is NOT simulating, they have access to everything
            if (isSuperAdmin && !simulatedPlan) return true;
            
            // If simulating or normal user, check plan limits first
            const activePlan = (isSuperAdmin && simulatedPlan) ? simulatedPlan : businessPlan;
            
            // 1. Check if the plan allows the feature
            const planAllows = hasFeature(activePlan, feature);
            if (!planAllows) return false;

            // 2. SuperAdmins ALWAYS have the personal 'role' permission if plan allows it
            if (isSuperAdmin) return true;

            // 3. Normal users check their role and permissions
            const isOwnerOrAdmin = userMetadata?.role === 'admin' || userMetadata?.role === 'owner' || userMetadata?.permissions?.includes('all');
            if (isOwnerOrAdmin) return true;

            return userMetadata?.permissions?.includes(feature);
        },
        isFeatureLocked: (feature) => {
            if (isSuperAdmin && !simulatedPlan) return false;
            const activePlan = (isSuperAdmin && simulatedPlan) ? simulatedPlan : businessPlan;
            const planAllows = hasFeature(activePlan, feature);
            return !planAllows && isMarketableFeature(feature);
        }
    };

    return (
        <AuthContext.Provider value={value}>
            {!loading && children}
        </AuthContext.Provider>
    );
};
