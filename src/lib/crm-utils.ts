
'use client';

/**
 * 🔱 NEURAL CRM UTILITY MATRIX 🔱
 */

export type HealthScoreResult = {
    score: number;
    status: 'Healthy' | 'Good' | 'Needs Attention' | 'At Risk';
    color: string;
};

/**
 * Calculates a dynamic health score based on customer activity metrics.
 */
export function calculateHealthScore(lastVisitDays: number, totalVisits: number, lifetimeValue: number): HealthScoreResult {
    // 1. Recency Weight (40%)
    let recencyScore = 100;
    if (lastVisitDays > 365) recencyScore = 10;
    else if (lastVisitDays > 180) recencyScore = 30;
    else if (lastVisitDays > 90) recencyScore = 60;
    else if (lastVisitDays > 30) recencyScore = 80;

    // 2. Frequency Weight (30%)
    let frequencyScore = 100;
    if (totalVisits === 0) frequencyScore = 0;
    else if (totalVisits === 1) frequencyScore = 30;
    else if (totalVisits < 5) frequencyScore = 60;
    else if (totalVisits < 10) frequencyScore = 80;

    // 3. Magnitude Weight (30%)
    let valueScore = 100;
    if (lifetimeValue === 0) valueScore = 0;
    else if (lifetimeValue < 1000) valueScore = 30;
    else if (lifetimeValue < 5000) valueScore = 60;
    else if (lifetimeValue < 20000) valueScore = 80;

    const finalScore = Math.round(
        (recencyScore * 0.4) + 
        (frequencyScore * 0.3) + 
        (valueScore * 0.3)
    );

    let status: HealthScoreResult['status'] = 'Healthy';
    let color = 'text-green-500';

    if (finalScore < 40) { status = 'At Risk'; color = 'text-red-500'; }
    else if (finalScore < 60) { status = 'Needs Attention'; color = 'text-orange-500'; }
    else if (finalScore < 80) { status = 'Good'; color = 'text-blue-500'; }

    return { score: finalScore, status, color };
}

/**
 * Generates an activity timeline node.
 */
export function createTimelineEvent(type: string, description: string, amount?: number) {
    return {
        type: type.toUpperCase(),
        description,
        amount,
        createdAt: new Date(),
    };
}
