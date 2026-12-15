import crypto from 'crypto'
import { NextFunction, Request, Response } from 'express'
import { CSRF_SECRET } from '../config'
import ForbiddenError from '../errors/forbidden-error'

const CSRF_COOKIE_NAME = '_csrf'
const CSRF_HEADER_NAME = 'x-csrf-token'
const signToken = (nonce: string) =>
    crypto.createHmac('sha256', CSRF_SECRET).update(nonce).digest('hex')

const tokensMatch = (actual: string, expected: string) => {
    const actualBuffer = Buffer.from(actual)
    const expectedBuffer = Buffer.from(expected)

    return (
        actualBuffer.length === expectedBuffer.length &&
        crypto.timingSafeEqual(actualBuffer, expectedBuffer)
    )
}

export const issueCsrfToken = (_req: Request, res: Response) => {
    const nonce = crypto.randomBytes(32).toString('hex')
    const csrfToken = signToken(nonce)

    res.cookie(CSRF_COOKIE_NAME, nonce, {
        httpOnly: true,
        sameSite: 'strict',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 1000,
    })
    res.status(200).json({ csrfToken })
}

export const csrfProtection = (
    req: Request,
    _res: Response,
    next: NextFunction
) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        return next()
    }

    const nonce = req.cookies?.[CSRF_COOKIE_NAME]
    const token = req.header(CSRF_HEADER_NAME)

    if (
        typeof nonce !== 'string' ||
        typeof token !== 'string' ||
        !tokensMatch(token, signToken(nonce))
    ) {
        return next(new ForbiddenError('Недействительный CSRF-токен'))
    }

    return next()
}
