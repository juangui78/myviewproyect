import mongoose from "mongoose";
import { RateLimiterMongo } from "rate-limiter-flexible";

let limiter;

//Funcion unicamente para el login, evitar ataque DDos o sobrecarga de la bd
export function getLimiters(){
  if (!limiter){
    const base = { storeClient: mongoose.connection, duration: 5 * 60 } //5 minutos cambiar mas adelante si se ve necesario
    limiter = {
      byIp : new RateLimiterMongo({ ...base, keyPrefix: 'loginIp', points: 30 }),
      byUser: new RateLimiterMongo({ ...base, keyPrefix: 'loginUser', points: 5})
    };
  }
  return limiter;
}