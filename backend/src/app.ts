import { errors } from 'celebrate'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import 'dotenv/config'
import express, { json, urlencoded } from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import mongoose from 'mongoose'
import path from 'path'
import { DB_ADDRESS, ORIGIN_ALLOW } from './config'
import { csrfProtection } from './middlewares/csrf'
import errorHandler from './middlewares/error-handler'
import { rejectUnsafeInput } from './middlewares/security'
import serveStatic from './middlewares/serverStatic'
import routes from './routes'

const { PORT = 3000 } = process.env
const app = express()

app.disable('x-powered-by')
app.set('trust proxy', 1)
app.set('query parser', 'simple')

app.use(
    helmet({
        crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
)
app.use(cookieParser())
app.use(
    cors({
        origin: ORIGIN_ALLOW,
        credentials: true,
        methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    })
)
app.options('*', cors({ origin: ORIGIN_ALLOW, credentials: true }))

const rateLimitPoints = Math.max(
    Number(process.env.RATE_LIMIT_POINTS) || 100,
    10
)
const rateLimitDuration = Math.max(
    Number(process.env.RATE_LIMIT_DURATION) || 60,
    1
)
app.use(
    rateLimit({
        windowMs: rateLimitDuration * 1000,
        limit: rateLimitPoints,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        message: { message: 'Слишком много запросов. Попробуйте позднее' },
    })
)

app.use(serveStatic(path.join(__dirname, 'public')))

app.use(urlencoded({ extended: false, limit: '100kb', parameterLimit: 50 }))
app.use(json({ limit: '100kb' }))

app.use(rejectUnsafeInput)
app.use(csrfProtection)
app.use(routes)
app.use(errors())
app.use(errorHandler)

const bootstrap = async () => {
    try {
        mongoose.set('strictQuery', true)
        await mongoose.connect(DB_ADDRESS)
        const server = app.listen(PORT, () => console.log('ok'))
        server.requestTimeout = 10_000
        server.headersTimeout = 15_000
        server.keepAliveTimeout = 5_000
    } catch (error) {
        console.error(error)
        process.exitCode = 1
    }
}

bootstrap()
