// 1. 必要なライブラリを読み込む
require('dotenv').config(); // .env ファイルの内容を process.env にロード
const express = require('express');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;

// 2. Expressアプリの初期化
const app = express();
app.set('trust proxy', 1);
app.use(express.static('public')); // 'public' フォルダを静的ファイル置き場として提供
const PORT = process.env.PORT || 5000;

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
        // アクセストークンをプロフィール情報に添付して次の処理に渡す
        profile.accessToken = accessToken;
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

// ログイン状態を確認するための中間処理（ミドルウェア）
function ensureAuthenticated(req, res, next) {
    if (req.isAuthenticated()) { // Passportが提供する、ログイン済みかチェックする関数
        return next(); // ログイン済みなら、次の処理へ進む
    }
    res.redirect('/'); // ログインしていなければ、トップページへリダイレクト
}

// YouTubeの再生リストを取得するAPIルート
// ensureAuthenticated を挟むことで、ログインしているユーザーのみアクセス可能にする
app.get('/api/playlists', ensureAuthenticated, async (req, res) => {
    try {
        // 1. Google APIのクライアントを初期化
        const { google } = require('googleapis');
        const oauth2Client = new google.auth.OAuth2();

        // 2. セッションからアクセストークンを取り出して、クライアントにセット
        oauth2Client.setCredentials({ access_token: req.user.accessToken });

        // 3. YouTube APIのインスタンスを作成
        const youtube = google.youtube({
            version: 'v3',
            auth: oauth2Client
        });

        // 4. APIを叩いて再生リストの情報を取得
        const response = await youtube.playlists.list({
            part: 'snippet,contentDetails', // 取得する情報の種類
            mine: true,                    // 認証しているユーザー自身のリストを取得
            maxResults: 25                 // 最大取得件数
        });

        // 5. 取得した結果をJSON形式でクライアントに返す
        res.json(response.data);

    } catch (error) {
        console.error('Error fetching playlists', error);
        res.status(500).send('Error fetching playlists');
    }
});

app.get('/api/user', (req, res) => {
    if (req.user) {
        res.json({ user: req.user }); // ログインしていればユーザー情報を返す
    } else {
        res.json({ user: null }); // していなければ null を返す
    }
});

// 特定の再生リストに含まれる動画一覧を取得するAPIルート
app.get('/api/playlist/:playlistId', ensureAuthenticated, async (req, res) => {
    const { playlistId } = req.params; // URLからplaylistIdを取得

    try {
        const { google } = require('googleapis');
        const oauth2Client = new google.auth.OAuth2();
        oauth2Client.setCredentials({ access_token: req.user.accessToken });

        const youtube = google.youtube({
            version: 'v3',
            auth: oauth2Client
        });

        // playlistItems.list APIを叩いて動画一覧を取得
        const response = await youtube.playlistItems.list({
            part: 'snippet',
            playlistId: playlistId,
            maxResults: 50 // 最大50件取得
        });

        res.json(response.data);

    } catch (error) {
        console.error('Error fetching playlist items', error);
        res.status(500).send('Error fetching playlist items');
    }
});

// 8. サーバーの起動
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
