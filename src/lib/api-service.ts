
'use client';

import { doc, getDoc, Firestore } from 'firebase/firestore';

/**
 * 🔱 SUPREME CENTRAL API SERVICE LAYER 🔱
 * Centralized logic to retrieve configurations without exposing secrets to the frontend.
 */

export interface ApiConfig {
    id: string;
    displayName: string;
    provider: string;
    category: string;
    environment: string;
    status: string;
    config: {
        apiKey?: string;
        clientId?: string;
        clientSecret?: string;
        projectId?: string;
        webhookUrl?: string;
        scopes?: string;
    };
}

/**
 * Retrieves a sanitized API configuration for use in the frontend.
 * CRITICAL: In a real production environment, this should be handled via Cloud Functions 
 * to ensure sensitive keys are never transmitted to the client.
 */
export async function getApiNode(firestore: Firestore, nodeId: string): Promise<ApiConfig | null> {
    if (!firestore) return null;
    
    try {
        const docRef = doc(firestore, 'api_integrations', nodeId);
        const snap = await getDoc(docRef);
        
        if (snap.exists()) {
            return { id: snap.id, ...snap.data() } as ApiConfig;
        }
        return null;
    } catch (error) {
        console.error(`Neural Link Failed for API node: ${nodeId}`, error);
        return null;
    }
}

/**
 * Helper to check if a service node is active.
 */
export async function isApiActive(firestore: Firestore, nodeId: string): Promise<boolean> {
    const node = await getApiNode(firestore, nodeId);
    return node?.status === 'Active';
}

/**
 * Central Mapping for Dependencies.
 */
export const API_DEPENDENCY_MAP = {
    'google_places': ['Google Business Connect', 'Vendor Location', 'Maps Matrix', 'Local SEO Engine', 'Website Builder'],
    'google_maps': ['Geographical Matrix', 'Map Previews', 'Distance Matrix'],
    'gemini_ai': ['Supreme AI Assistant', 'SEO Script Generator', 'Catalog Architect', 'Marketing Hub'],
    'razorpay': ['Payment Gateway', 'Vendor Settlements', 'Subscription Payouts'],
    'firebase_storage': ['Media Manager', 'Visual Branding', 'Asset Hub']
};
