/**
 * Server-side widget loaders: the shared loaders wired to the server's token
 * rotation, response cache and avatar fetcher.
 */
import { createLoaders } from "../../shared/widgets/github/loaders.js"
import { http } from "./client.js"
import { getBase64Image } from "../utils.js"

export const LOADERS = createLoaders(http, { avatar: getBase64Image })
