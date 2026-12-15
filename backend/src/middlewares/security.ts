import { NextFunction, Request, Response } from 'express'
import BadRequestError from '../errors/bad-request-error'

const unsafeKey = /[$.[\]]|^__proto__$|^constructor$|^prototype$/

const hasUnsafeKey = (value: unknown): boolean => {
    if (Array.isArray(value)) {
        return value.some(hasUnsafeKey)
    }

    if (!value || typeof value !== 'object') {
        return false
    }

    return Object.entries(value).some(
        ([key, nestedValue]) =>
            unsafeKey.test(key) || hasUnsafeKey(nestedValue)
    )
}

export const rejectUnsafeInput = (
    req: Request,
    _res: Response,
    next: NextFunction
) => {
    if (
        hasUnsafeKey(req.body) ||
        hasUnsafeKey(req.query) ||
        hasUnsafeKey(req.params)
    ) {
        return next(new BadRequestError('Недопустимые параметры запроса'))
    }

    return next()
}

export const parsePositiveInteger = (
    value: unknown,
    fallback: number,
    maximum: number
) => {
    const parsed = Number(value)

    if (!Number.isSafeInteger(parsed) || parsed < 1) {
        return fallback
    }

    return Math.min(parsed, maximum)
}
