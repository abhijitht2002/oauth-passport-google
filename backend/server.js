require('dotenv').config()

const express = require('express')
const session = require('express-session')
const passport = require('passport');
const User = require('./User');
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const mongoose = require("mongoose");

const app = express()

app.use(
    session({
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false,
    })
)

app.use(passport.initialize())
app.use(passport.session())

// mongoose connect
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log("MongoDB connected"))
    .catch(err => console.log(err));

// Configure Passport.js GoogleStrategy
passport.use(new GoogleStrategy(
    {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: "/auth/google/callback",
        passReqToCallback: true,
    },
    async (request, accessToken, refreshToken, profile, done) => {
        try {
            let user = await User.findOne({ googleId: profile.id });
            if (user) {
                return done(null, user);
            } else {
                const newUser = new User({
                    name: profile.displayName,
                    email: profile.emails[0].value,
                    googleId: profile.id,
                    avatar: profile.photos[0].value,
                    provider: "google"
                });
                user = await newUser.save();
                return done(null, user);
            }
        } catch (error) {
            return done(error);
        }
    }
))

// Serialize user to store in the session
passport.serializeUser((user, done) => {
    done(null, user);
});

// Deserialize user from the session
passport.deserializeUser(async (id, done) => {
    try {
        const user = await User.findById(id);
        done(null, user);
    } catch (error) {
        done(error);
    }
});

// Define routes
app.get('/', (req, res) => {
    res.send('<a href="http://localhost:5000/auth/google">Sign in With Google</a>');
});

app.get(
    '/auth/google',
    passport.authenticate('google', { scope: ['email', 'profile'] })
);

app.get(
    '/auth/google/callback',
    passport.authenticate('google', {
        successRedirect: '/dashboard',
        failureRedirect: '/auth/google/failure',
    })
);

app.get('/dashboard', (req, res) => {
    if (req.user) {
        res.send('<div>hello baby <br><a href="/logout">Logout</a> </div>');
    } else {
        res.redirect('/');
    }
});

app.get('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('Failed to destroy session', err);
            return res.redirect('/'); // Redirect to the home page
        }

        res.redirect('/'); // Redirect to the home page
    });
});

app.listen(process.env.PORT, () => {
    console.log(`Server running on http://localhost:${process.env.PORT}`);;
})
