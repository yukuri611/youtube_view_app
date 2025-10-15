// 1. 必要なライブラリを読み込む
require('dotenv').config(); // .env ファイルの内容を process.env にロード
const express = require('express');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;

// 2. Expressアプリの初期化
const app = express();
const PORT = process.env.PORT || 5000; // Herokuなどの環境にも対応

// 3. セッションの設定
app.use(session({
    secret: process.env.SESSION_SECRET, // .env ファイルから読み込んだ秘密のキー
    resave: false,
    saveUninitialized: true,
}));

// 4. Passportの初期化とセッションへの組み込み
app.use(passport.initialize());
app.use(passport.session());

// 5. Passportの設定 (Google戦略)
passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: "/auth/google/callback" // Google Cloudで設定したリダイレクトURI
},
    // Googleからプロフィール情報が返ってきた後の処理
    (accessToken, refreshToken, profile, done) => {
        // ここでユーザー情報をデータベースに保存するなどの処理を行う
        // 今回は、取得したプロフィール情報をそのまま次の処理に渡す
        console.log("Access Token:", accessToken);
        console.log("Profile:", profile);
        return done(null, profile);
    }
));

// 6. セッション管理のためのシリアライズ・デシリアライズ
// ユーザー情報をセッションに保存する処理
passport.serializeUser((user, done) => {
    done(null, user);
});
// セッションからユーザー情報を復元する処理
passport.deserializeUser((obj, done) => {
    done(null, obj);
});


// 7. ルーティング（URLのパスと処理の紐付け）

// Expressの基本的なルート
app.get('/', (req, res) => {
    // ログインしていればユーザー名、していなければ「Guest」と表示
    const userName = req.user ? req.user.displayName : 'Guest';
    res.send(`Hello, ${userName}! <a href="/auth/google">Login with Google</a>`);
});

// Google認証を開始するルート
app.get('/auth/google',
    passport.authenticate('google', {
        scope: ['profile', 'email', 'https://www.googleapis.com/auth/youtube.readonly']
    })
);

// Google認証後のコールバックルート
app.get('/auth/google/callback',
    passport.authenticate('google', { failureRedirect: '/' }),
    (req, res) => {
        // 認証成功！トップページにリダイレクト
        res.redirect('/');
    }
);

// ログアウト用のルート
app.get('/logout', (req, res, next) => {
    req.logout((err) => {
        if (err) { return next(err); }
        res.redirect('/');
    });
});

// 8. サーバーの起動
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
