// グローバル変数としてplayerを定義
let player;

// ページの読み込みが完了したら実行
window.addEventListener('load', async () => {
    const userResponse = await fetch('/api/user');
    const userData = await userResponse.json();

    if (userData.user) {
        // --- ログインしている場合の処理 ---
        document.getElementById('user-name').textContent = userData.user.displayName;
        document.getElementById('auth-status').innerHTML = `
            <p>ようこそ、 <span id="user-name">${userData.user.displayName}</span> さん</p>
            <a href="/logout"><button>ログアウト</button></a>
        `;
        document.getElementById('main-content').style.display = 'block';
        fetchAndDisplayPlaylists(); // ログイン時に再生リストを自動で取得
    }
});

// 再生リストを取得して表示する関数
async function fetchAndDisplayPlaylists() {
    const playlistContainer = document.getElementById('playlist-container');
    playlistContainer.innerHTML = '<li>読み込み中...</li>';

    const response = await fetch('/api/playlists');
    const data = await response.json();

    playlistContainer.innerHTML = ''; // クリア

    if (data.items && data.items.length > 0) {
        data.items.forEach(item => {
            const li = document.createElement('li');
            li.textContent = item.snippet.title;
            li.style.cursor = 'pointer'; // クリックできることを示す
            // li要素に、クリックされた時の動作を追加
            li.addEventListener('click', () => {
                fetchAndDisplayVideos(item.id); // クリックされたら、そのリストの動画を取得
            });
            playlistContainer.appendChild(li);
        });
    } else {
        playlistContainer.innerHTML = '<li>再生リストが見つかりませんでした。</li>';
    }
}

// 特定の再生リストの動画を取得して表示する関数
async function fetchAndDisplayVideos(playlistId) {
    const videoContainer = document.getElementById('video-container');
    videoContainer.innerHTML = '<li>読み込み中...</li>';

    const response = await fetch(`/api/playlist/${playlistId}`);
    const data = await response.json();

    videoContainer.innerHTML = ''; // クリア

    if (data.items && data.items.length > 0) {
        data.items.forEach(item => {
            const li = document.createElement('li');
            li.textContent = item.snippet.title;
            li.style.cursor = 'pointer';
            // 動画タイトルがクリックされたら、動画を再生
            li.addEventListener('click', () => {
                playVideo(item.snippet.resourceId.videoId);
            });
            videoContainer.appendChild(li);
        });
    } else {
        videoContainer.innerHTML = '<li>この再生リストに動画はありません。</li>';
    }
}

// YouTube IFrame Player APIを非同期で読み込む
const tag = document.createElement('script');
tag.src = "https://www.youtube.com/iframe_api";
const firstScriptTag = document.getElementsByTagName('script')[0];
firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);

// APIの準備ができたら呼ばれる関数 (関数名は変更不可)
function onYouTubeIframeAPIReady() {
    // playerオブジェクトは、最初の動画再生時に作成される
}

// 指定された動画IDで動画を再生する関数
function playVideo(videoId) {
    if (player) {
        // プレーヤーが既にあれば、動画をロードして再生
        player.loadVideoById(videoId);
    } else {
        // プレーヤーがなければ、新しく作成
        player = new YT.Player('player', {
            height: '360',
            width: '640',
            videoId: videoId,
            events: {
                'onReady': (event) => event.target.playVideo() // 準備ができたら再生開始
            }
        });
    }
}
