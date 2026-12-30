import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { dbConnected } from '@/api/libs/mongoose';
import User from '@/api/models/users'
import Company from "@/api/models/company";
import bcrypt from "bcryptjs";
import { getLimiters } from "@/api/libs/rateLimitLogin";

dbConnected();

const AuthOptions ={
  providers : [
    Credentials({
      name : 'credentials',
      credentials : {
        email : {label : 'email', type:'text'},
        password :{label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        await dbConnected();

        const {  byIp, byUser } = getLimiters();
        const ip = req?.headers?.["x-forwarded-for"]?.split(",")[0].trim() ?? "desconocida";
        const clave = `${ip}:${credentials?.email.trim().toLowerCase()}`;

        try {
          await byIp.consume(ip);
          const r = await byUser.consume(clave);
        } catch (error) {
          throw new Error("Too many request");
        }
        
        const userFound = await User.findOne(
          {email : credentials?.email},
          {
            _id: 1,
            name: 1,
            lastName: 1,
            email: 1,
            configuration : 1,
            type : 1,
            password: 1,
            id_Company: 1
          }
        );
        
        if (!userFound) throw new Error("Usuario no encontrado");

        const password = await bcrypt.compare(credentials?.password, userFound.password); //validate if the password math
        if (!password) throw new Error("Contraseña invalida");

        const planUser = await Company.findById(userFound.id_Company);

        const userWithData = {
          _id: userFound._id,
          name: userFound.name,
          lastName: userFound.lastName,
          email: userFound.email,
          configuration : userFound.configurations,
          rol : userFound.type,
          plan : planUser.plan,
          id_company : planUser._id
        };

        await byUser.delete(clave);
        
        const user = userWithData;
        return user;
      }
    })
  ], 
  callbacks : {
    jwt({account, token, user, profile, session}){
      if (user) token.user = user;
      return token;
    },
    session({session, token}){
      session.user = token.user;
      return session;
    }
  },
  pages : {
    signIn : "/login"
  }  
};

const handler = NextAuth(AuthOptions);

export { handler as GET, handler as POST, AuthOptions}