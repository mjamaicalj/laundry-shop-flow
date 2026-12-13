// =========================================
// LAUNDRY PRICE CALCULATOR
// =========================================

function validationError(message) {

    const error = new Error(message);

    error.status = 400;

    return error;

}

// Convert a decimal value into integer units.
// This prevents floating-point calculation errors.

function toScaledInteger(value, label, maximum) {

    if (

        typeof value !== 'number' &&
        typeof value !== 'string'

    ) {

        throw validationError(
            `${label} must be a valid number.`
        );

    }

    const text = String(value).trim();

    if (!/^\d+(\.\d{1,2})?$/.test(text)) {

        throw validationError(
            `${label} must have at most two decimal places.`
        );

    }

    const number = Number(text);

    if (

        !Number.isFinite(number) ||
        number > maximum

    ) {

        throw validationError(
            `${label} exceeds the allowed limit.`
        );

    }

    return Math.round(number * 100);

}

// =========================================
// CALCULATE TOTAL LAUNDRY PRICE
// =========================================

export function calculateLaundryPrice(

    weight,

    ratePerKg,

    additionalFee = 0

) {

    const weightUnits = toScaledInteger(

        weight,

        'Laundry weight',

        1000

    );

    const rateCents = toScaledInteger(

        ratePerKg,

        'Service rate',

        100000

    );

    const feeCents = toScaledInteger(

        additionalFee,

        'Additional fee',

        100000

    );

    if (weightUnits <= 0) {

        throw validationError(
            'Laundry weight must be greater than zero.'
        );

    }

    if (rateCents <= 0) {

        throw validationError(
            'Service rate must be greater than zero.'
        );

    }

    const subtotalCents = Math.round(

        (weightUnits * rateCents) / 100

    );

    const totalCents =

        subtotalCents + feeCents;

    return {

        weight: weightUnits / 100,

        ratePerKg: rateCents / 100,

        subtotal: subtotalCents / 100,

        additionalFee: feeCents / 100,

        total: totalCents / 100

    };

}

export function calculateOrderPrice(
    weight,
    ratePerKg,
    additionalFee = 0,
    deliveryFee = 0
) {
    const pricing = calculateLaundryPrice(
        weight,
        ratePerKg,
        additionalFee
    );

    if (![0, 50].includes(deliveryFee)) {
        throw validationError('Invalid delivery fee.');
    }

    return {
        ...pricing,
        deliveryFee,
        total: (
            Math.round(pricing.total * 100) +
            deliveryFee * 100
        ) / 100
    };
}
