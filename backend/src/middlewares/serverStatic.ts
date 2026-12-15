import express from 'express'
import path from 'path'

export default function serveStatic(baseDir: string) {
    return express.static(path.resolve(baseDir), {
        dotfiles: 'deny',
        fallthrough: true,
        index: false,
        redirect: false,
        maxAge: '1h',
    })
}
