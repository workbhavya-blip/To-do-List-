(() => {
  const auth = window.BloomListAuth;
  const $ = (selector) => document.querySelector(selector);
  const BUCKET = "motivation-vault";
  const MAX_FILE_SIZE = 262_144_000;
  const MIME_BY_EXTENSION = new Map([
    ["mp4", "video/mp4"],
    ["mov", "video/quicktime"],
    ["webm", "video/webm"],
    ["ogv", "video/ogg"],
    ["ogg", "video/ogg"],
  ]);
  const EXTENSION_BY_MIME = new Map([...MIME_BY_EXTENSION].map(([extension, mime]) => [mime, extension]));
  const CATEGORY_LABELS = {
    family: "My Family",
    future_self: "Messages to My Future Self",
    friends_mentors: "Friends & Mentors",
    personal_memories: "Personal Memories",
    special_moments: "Special Moments",
  };
  const vaultStatus = $("#motivation-vault-status");
  const gallery = $("#vault-video-grid");
  const uploadDialog = $("#vault-upload-dialog");
  const metadataForm = $("#vault-metadata-form");
  const uploadStatus = $("#vault-upload-status");
  const uploadProgress = $("#vault-upload-progress");
  const recorderDialog = $("#vault-recorder-dialog");
  const recorderPreview = $("#vault-recorder-preview");
  const recorderStatus = $("#vault-recorder-status");
  const playerDialog = $("#vault-player-dialog");
  const playerVideo = $("#vault-player-video");
  const playerStatus = $("#vault-player-status");
  let videos = [];
  let pendingFile = null;
  let editingVideo = null;
  let featuredVideo = null;
  let recorder = null;
  let recordingStream = null;
  let recordingChunks = [];
  let recordingCancelled = false;
  let recordingStartedAt = 0;
  let recordingTimer = 0;
  let videoLoadRequest = 0;

  if (!auth?.client || !auth.getUser()) {
    throw new Error("The Motivation Vault requires an authenticated BloomList account.");
  }

  function setStatus(element, message, isError = false) {
    element.textContent = message;
    element.classList.toggle("is-error", isError);
  }

  function reportVaultError(message, error) {
    console.error(message, error);
    setStatus(vaultStatus, `${message} Check your connection and Supabase setup, then try again.`, true);
  }

  function normalizeMimeType(value) {
    return String(value || "").split(";")[0].trim().toLowerCase();
  }

  function validateFile(file) {
    if (!file || !(file instanceof File)) return { error: "Choose a video recording first." };
    if (file.size < 1) return { error: "That video file is empty. Choose another recording." };
    if (file.size > MAX_FILE_SIZE) return { error: "Videos must be 250 MB or smaller. Try a shorter recording or a smaller export." };
    const extension = file.name.split(".").pop()?.toLowerCase() || "";
    const expectedMime = MIME_BY_EXTENSION.get(extension);
    const reportedMime = normalizeMimeType(file.type);
    const contentType = reportedMime || expectedMime;
    if (!expectedMime || !contentType || !EXTENSION_BY_MIME.has(contentType) || expectedMime !== contentType) {
      return { error: "Choose an MP4, MOV, WebM, OGV, or OGG video that your browser can play." };
    }
    return { contentType, extension };
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Saved in your vault";
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
  }

  function categoryLabel(category) {
    return CATEGORY_LABELS[category] || CATEGORY_LABELS.personal_memories;
  }

  function clearRecorderPreview() {
    recorderPreview.removeAttribute("src");
    recorderPreview.srcObject = null;
    recorderPreview.hidden = true;
  }

  function createIcon(name, extraClass = "") {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("pixel-icon");
    if (extraClass) svg.classList.add(extraClass);
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `pixel-art-icons.svg?v=3#${name}`);
    svg.append(use);
    return svg;
  }

  function createTextElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    element.textContent = text;
    return element;
  }

  function makeButton(text, className, action, videoId) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.dataset.vaultAction = action;
    button.dataset.videoId = videoId;
    button.textContent = text;
    return button;
  }

  function filterVideos() {
    const search = $("#vault-search").value.trim().toLocaleLowerCase();
    const category = $("#vault-category-filter").value;
    const favoritesOnly = $("#vault-favorites-only").checked;
    return videos.filter((video) => {
      if (category !== "all" && video.category !== category) return false;
      if (favoritesOnly && !video.is_favorite) return false;
      if (!search) return true;
      const searchable = [
        video.title,
        video.description,
        video.personal_note,
        video.open_when,
        categoryLabel(video.category),
      ].join(" ").toLocaleLowerCase();
      return searchable.includes(search);
    });
  }

  function renderFeatured() {
    featuredVideo = videos.find((video) => video.is_favorite && video.signedUrl) ||
      videos.find((video) => video.signedUrl) || null;
    const container = $("#vault-featured-preview");
    const preview = $("#vault-featured-video");
    container.hidden = !featuredVideo;
    if (!featuredVideo) {
      preview.removeAttribute("src");
      preview.load();
      return;
    }
    preview.src = featuredVideo.signedUrl;
    preview.load();
    preview.setAttribute("aria-label", `Preview of ${featuredVideo.title}`);
  }

  function renderVideoCard(video) {
    const card = document.createElement("article");
    card.className = "vault-video-card";
    const thumbnail = document.createElement("div");
    thumbnail.className = "vault-thumbnail";
    if (video.signedUrl) {
      const preview = document.createElement("video");
      preview.src = video.signedUrl;
      preview.preload = "metadata";
      preview.muted = true;
      preview.playsInline = true;
      preview.setAttribute("aria-label", `Video thumbnail for ${video.title}`);
      preview.addEventListener("loadeddata", () => {
        if (preview.duration > 0) preview.currentTime = Math.min(0.1, preview.duration / 2);
      }, { once: true });
      preview.addEventListener("error", () => {
        preview.removeAttribute("src");
        preview.load();
      }, { once: true });
      thumbnail.append(preview);
    } else {
      thumbnail.append(createIcon("heart"));
    }
    const play = document.createElement("button");
    play.type = "button";
    play.className = "vault-thumbnail-play";
    play.dataset.vaultAction = "play";
    play.dataset.videoId = video.id;
    play.setAttribute("aria-label", `Play ${video.title}`);
    play.append(createIcon("sun"));
    thumbnail.append(play);

    const copy = document.createElement("div");
    copy.className = "vault-video-copy";
    const heading = document.createElement("div");
    heading.className = "vault-video-heading";
    const title = createTextElement("h3", "", video.title);
    const favorite = document.createElement("button");
    favorite.type = "button";
    favorite.className = "vault-favorite-button";
    favorite.dataset.vaultAction = "favorite";
    favorite.dataset.videoId = video.id;
    favorite.setAttribute("aria-pressed", String(Boolean(video.is_favorite)));
    favorite.setAttribute("aria-label", `${video.is_favorite ? "Remove from" : "Add to"} favourites: ${video.title}`);
    favorite.append(createIcon("heart"));
    favorite.append(document.createTextNode(video.is_favorite ? "Saved" : "Favourite"));
    heading.append(title, favorite);

    const date = document.createElement("time");
    date.className = "vault-video-date";
    date.dateTime = video.created_at;
    date.textContent = `Saved ${formatDate(video.created_at)}`;
    const category = createTextElement("p", "vault-video-category", categoryLabel(video.category));
    copy.append(heading, date, category);
    if (video.description) copy.append(createTextElement("p", "vault-video-description", video.description));
    if (video.personal_note) copy.append(createTextElement("p", "vault-video-note", video.personal_note));
    if (video.open_when) copy.append(createTextElement("p", "vault-video-open-when", video.open_when));

    const actions = document.createElement("div");
    actions.className = "vault-video-actions";
    actions.append(
      makeButton("Edit details", "vault-card-action", "edit", video.id),
      makeButton("Delete", "vault-card-action is-danger", "delete", video.id),
    );
    copy.append(actions);
    card.append(thumbnail, copy);
    return card;
  }

  function renderGallery() {
    const filtered = filterVideos();
    gallery.replaceChildren(...filtered.map(renderVideoCard));
    const noRecordings = videos.length === 0;
    $("#vault-empty-state").hidden = !noRecordings;
    $("#vault-filter-empty").hidden = noRecordings || filtered.length > 0;
    gallery.hidden = noRecordings || filtered.length === 0;
    renderFeatured();
  }

  async function loadVideos() {
    if (window.location.hash !== "#motivation-vault") return false;
    const request = ++videoLoadRequest;
    gallery.setAttribute("aria-busy", "true");
    try {
      const user = auth.getUser();
      const { data, error } = await auth.client.from("motivation_videos")
        .select("id,user_id,storage_path,title,description,personal_note,open_when,category,is_favorite,content_type,file_size,original_filename,created_at,updated_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;

      const storage = auth.client.storage.from(BUCKET);
      const records = await Promise.all((data || []).map(async (video) => {
        const { data: signedData, error: signedError } = await storage.createSignedUrl(video.storage_path, 3600);
        if (signedError) {
          console.error(`Could not create a private playback link for ${video.id}.`, signedError);
          return { ...video, signedUrl: "", playbackError: true };
        }
        return { ...video, signedUrl: signedData.signedUrl, playbackError: false };
      }));
      if (request !== videoLoadRequest) return false;
      videos = records;
      renderGallery();
      if (records.some((video) => video.playbackError)) {
        setStatus(vaultStatus, "Some private playback links could not be prepared. Try reloading the vault.", true);
      } else {
        setStatus(vaultStatus, "");
      }
      return true;
    } catch (error) {
      if (request === videoLoadRequest) {
        gallery.replaceChildren();
        gallery.hidden = true;
        $("#vault-empty-state").hidden = true;
        $("#vault-filter-empty").hidden = true;
        reportVaultError("Your private recordings could not load.", error);
      }
      return false;
    } finally {
      if (request === videoLoadRequest) gallery.removeAttribute("aria-busy");
    }
  }

  function showUploadDialog(file, defaultCategory = "personal_memories") {
    const validation = validateFile(file);
    if (validation.error) {
      setStatus(vaultStatus, validation.error, true);
      return;
    }
    pendingFile = file;
    editingVideo = null;
    metadataForm.reset();
    $("#vault-upload-title").textContent = "Save a recording";
    $("#vault-upload-submit").textContent = "Save recording";
    $("#vault-video-category").value = defaultCategory;
    $("#vault-video-favorite").checked = false;
    $("#vault-selected-file").textContent = `${file.name} · ${(file.size / (1024 * 1024)).toFixed(1)} MB`;
    setStatus(uploadStatus, "");
    uploadProgress.hidden = true;
    uploadProgress.removeAttribute("value");
    uploadDialog.showModal();
  }

  function showEditDialog(video) {
    pendingFile = null;
    editingVideo = video;
    metadataForm.reset();
    $("#vault-upload-title").textContent = "Edit recording details";
    $("#vault-upload-submit").textContent = "Save changes";
    $("#vault-selected-file").textContent = `Saved ${formatDate(video.created_at)} · ${video.original_filename}`;
    $("#vault-video-title").value = video.title;
    $("#vault-video-description").value = video.description;
    $("#vault-video-category").value = video.category;
    $("#vault-video-note").value = video.personal_note;
    $("#vault-video-open-when").value = video.open_when;
    $("#vault-video-favorite").checked = video.is_favorite;
    setStatus(uploadStatus, "");
    uploadProgress.hidden = true;
    uploadDialog.showModal();
  }

  function setUploadBusy(busy) {
    $("#vault-upload-submit").disabled = busy;
    $("#vault-upload-cancel").disabled = busy;
    $("#vault-upload-close").disabled = busy;
  }

  async function uploadFileWithProgress(path, file, contentType) {
    const config = window.BLOOMLIST_SUPABASE_CONFIG;
    if (!config?.url || !config?.anonKey) {
      throw new Error("Supabase storage is not configured in this BloomList build.");
    }
    const { data, error } = await auth.client.auth.getSession();
    if (error) throw error;
    const accessToken = data.session?.access_token;
    if (!accessToken) throw new Error("Your sign-in expired. Sign in again before uploading.");

    const encodedPath = path.split("/").map(encodeURIComponent).join("/");
    const endpoint = `${config.url.replace(/\/+$/, "")}/storage/v1/object/${BUCKET}/${encodedPath}`;
    uploadProgress.hidden = false;
    uploadProgress.value = 0;
    setStatus(uploadStatus, "Getting your private upload ready…");

    await new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open("POST", endpoint, true);
      request.setRequestHeader("apikey", config.anonKey);
      request.setRequestHeader("Authorization", `Bearer ${accessToken}`);
      request.setRequestHeader("Content-Type", contentType);
      request.setRequestHeader("cache-control", "3600");
      request.setRequestHeader("x-upsert", "false");
      request.upload.addEventListener("progress", (event) => {
        if (event.lengthComputable) {
          const percent = Math.round((event.loaded / event.total) * 100);
          uploadProgress.value = percent;
          setStatus(uploadStatus, `Uploading your private recording… ${percent}%`);
        } else {
          uploadProgress.removeAttribute("value");
          setStatus(uploadStatus, "Uploading your private recording…");
        }
      });
      request.addEventListener("load", () => {
        if (request.status >= 200 && request.status < 300) {
          uploadProgress.value = 100;
          resolve();
          return;
        }
        let responseMessage = "";
        try {
          const response = JSON.parse(request.responseText);
          responseMessage = response.message || response.error || "";
        } catch (error) {
          console.error("Could not parse the Supabase Storage upload error response.", error);
        }
        reject(new Error(responseMessage || `Private storage returned HTTP ${request.status}.`));
      });
      request.addEventListener("error", () => reject(new Error("Could not reach Supabase Storage. Check your connection and try again.")));
      request.addEventListener("abort", () => reject(new Error("The video upload was interrupted.")));
      request.send(file);
    });
  }

  function getMetadata() {
    const metadata = {
      title: $("#vault-video-title").value.trim(),
      description: $("#vault-video-description").value.trim(),
      category: $("#vault-video-category").value,
      personal_note: $("#vault-video-note").value.trim(),
      open_when: $("#vault-video-open-when").value.trim(),
      is_favorite: $("#vault-video-favorite").checked,
    };
    if (!metadata.title) throw new Error("Add a short title before saving this recording.");
    if (!Object.hasOwn(CATEGORY_LABELS, metadata.category)) {
      throw new Error("Choose one of the listed recording categories.");
    }
    return metadata;
  }

  async function saveMetadataEdit() {
    const user = auth.getUser();
    const updates = getMetadata();
    const { data, error } = await auth.client.from("motivation_videos")
      .update(updates)
      .eq("id", editingVideo.id)
      .eq("user_id", user.id)
      .select("id,user_id,storage_path,title,description,personal_note,open_when,category,is_favorite,content_type,file_size,original_filename,created_at,updated_at")
      .single();
    if (error) throw error;
    videos = videos.map((video) => video.id === data.id
      ? { ...data, signedUrl: video.signedUrl, playbackError: video.playbackError }
      : video);
    renderGallery();
    uploadDialog.close();
    setStatus(vaultStatus, "Your recording details are saved.");
  }

  async function saveNewRecording() {
    const user = auth.getUser();
    if (!user?.id) throw new Error("Sign in again before saving this recording.");
    if (!pendingFile) throw new Error("Choose or record a video before saving it.");
    const validation = validateFile(pendingFile);
    if (validation.error) throw new Error(validation.error);
    if (typeof crypto.randomUUID !== "function") {
      throw new Error("This browser cannot create a secure upload name. Update your browser and try again.");
    }
    const path = `${user.id}/${crypto.randomUUID()}.${validation.extension}`;
    let uploaded = false;
    try {
      await uploadFileWithProgress(path, pendingFile, validation.contentType);
      uploaded = true;
      const record = {
        user_id: user.id,
        storage_path: path,
        ...getMetadata(),
        content_type: validation.contentType,
        file_size: pendingFile.size,
        original_filename: pendingFile.name.slice(0, 255),
      };
      const { error } = await auth.client.from("motivation_videos").insert(record);
      if (error) throw error;
    } catch (error) {
      if (uploaded) {
        const { error: cleanupError } = await auth.client.storage.from(BUCKET).remove([path]);
        if (cleanupError) {
          console.error("Could not clean up the private video after its metadata save failed.", cleanupError);
          throw new Error(`The video file uploaded, but its details could not be saved and cleanup also failed. ${error.message}`);
        }
      }
      throw error;
    }
    setStatus(uploadStatus, "Your recording is safely saved.");
    setStatus(vaultStatus, "Your recording is saved in your private vault.");
    uploadDialog.close();
    await loadVideos();
  }

  async function handleMetadataSubmit(event) {
    event.preventDefault();
    setUploadBusy(true);
    try {
      if (editingVideo) await saveMetadataEdit();
      else await saveNewRecording();
    } catch (error) {
      console.error("Could not save Motivation Vault details.", error);
      setStatus(uploadStatus, `Your recording could not be saved. ${error.message}`, true);
    } finally {
      setUploadBusy(false);
    }
  }

  async function toggleFavorite(video) {
    const user = auth.getUser();
    const nextValue = !video.is_favorite;
    const { data, error } = await auth.client.from("motivation_videos")
      .update({ is_favorite: nextValue })
      .eq("id", video.id)
      .eq("user_id", user.id)
      .select("id,is_favorite")
      .single();
    if (error) throw error;
    videos = videos.map((item) => item.id === data.id ? { ...item, is_favorite: data.is_favorite } : item);
    renderGallery();
  }

  async function deleteVideo(video) {
    if (!window.confirm(`Permanently remove “${video.title}” and its private recording? This cannot be undone.`)) return;
    const user = auth.getUser();
    const { error: storageError } = await auth.client.storage.from(BUCKET).remove([video.storage_path]);
    if (storageError) throw storageError;
    const { error: metadataError } = await auth.client.from("motivation_videos")
      .delete()
      .eq("id", video.id)
      .eq("user_id", user.id);
    if (metadataError) {
      throw new Error(`The video file was removed, but its library record could not be cleared. Retry deleting this card. ${metadataError.message}`);
    }
    videos = videos.filter((item) => item.id !== video.id);
    renderGallery();
    setStatus(vaultStatus, "That recording has been removed from your vault.");
  }

  async function openPlayer(video) {
    if (!video) {
      setStatus(vaultStatus, "Add a recording first, and it will be here when you need encouragement.");
      return;
    }
    setStatus(playerStatus, "Opening your private recording…");
    const { data, error } = await auth.client.storage.from(BUCKET)
      .createSignedUrl(video.storage_path, 3600);
    if (error) throw error;
    $("#vault-player-title").textContent = video.title;
    playerVideo.src = data.signedUrl;
    playerVideo.load();
    playerDialog.showModal();
    try {
      await playerVideo.play();
      setStatus(playerStatus, "");
    } catch (playError) {
      setStatus(playerStatus, "Your recording is ready. Press Play whenever you're ready.");
    }
  }

  async function handleGalleryAction(event) {
    const button = event.target.closest("[data-vault-action]");
    if (!button) return;
    const video = videos.find((item) => item.id === button.dataset.videoId);
    if (!video) return;
    button.disabled = true;
    try {
      if (button.dataset.vaultAction === "play") await openPlayer(video);
      if (button.dataset.vaultAction === "favorite") await toggleFavorite(video);
      if (button.dataset.vaultAction === "edit") showEditDialog(video);
      if (button.dataset.vaultAction === "delete") await deleteVideo(video);
    } catch (error) {
      console.error("Could not complete the Motivation Vault action.", error);
      setStatus(vaultStatus, `That action could not be completed. ${error.message}`, true);
    } finally {
      button.disabled = false;
    }
  }

  async function playFeatured() {
    if (featuredVideo) {
      try {
        await openPlayer(featuredVideo);
      } catch (error) {
        console.error("Could not open the featured vault recording.", error);
        setStatus(vaultStatus, `This private recording could not be opened. ${error.message}`, true);
      }
    } else {
      await playEncouragement();
    }
  }

  async function playEncouragement() {
    if (videos.length === 0) {
      setStatus(vaultStatus, "Your shelf is ready whenever you are. Add a recording to keep a little encouragement close.");
      return;
    }
    const favorites = videos.filter((video) => video.is_favorite);
    const choices = favorites.length ? favorites : videos;
    const selected = choices[Math.floor(Math.random() * choices.length)];
    try {
      await openPlayer(selected);
    } catch (error) {
      console.error("Could not open an encouragement recording.", error);
      setStatus(vaultStatus, `This private recording could not be opened. ${error.message}`, true);
    }
  }

  function openFilePicker() {
    $("#vault-file-input").click();
  }

  function updateRecorderSupport() {
    const supported = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
    $("#vault-record-video").disabled = !supported;
    $("#vault-recording-support").textContent = supported
      ? "Camera and microphone access are requested only after you choose to start recording."
      : "This browser cannot record video here. You can still add a video file from your device.";
  }

  function stopRecordingTimer() {
    window.clearInterval(recordingTimer);
    recordingTimer = 0;
  }

  function closeRecordingTracks(stream = recordingStream) {
    if (stream) stream.getTracks().forEach((track) => track.stop());
    if (recordingStream === stream) recordingStream = null;
    recorderPreview.srcObject = null;
  }

  function formatRecordingTime(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }

  function cancelRecording() {
    recordingCancelled = true;
    stopRecordingTimer();
    if (recorder?.state === "recording") recorder.stop();
    closeRecordingTracks();
    recorderDialog.close();
  }

  function cameraErrorMessage(error) {
    if (error?.name === "NotAllowedError" || error?.name === "SecurityError") {
      return "Camera or microphone permission was not granted. You can allow access in your browser settings or upload a video file instead.";
    }
    if (error?.name === "NotFoundError" || error?.name === "DevicesNotFoundError") {
      return "No camera or microphone was found. You can upload a video file from your device instead.";
    }
    if (error?.name === "NotReadableError" || error?.name === "TrackStartError") {
      return "The camera or microphone is busy in another app. Close that app and try again.";
    }
    return error?.message || "The camera could not start. You can upload a video file instead.";
  }

  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setStatus(recorderStatus, "This browser does not support in-page video recording. Add a video file instead.", true);
      return;
    }
    $("#vault-recorder-start").disabled = true;
    setStatus(recorderStatus, "Waiting for camera and microphone permission…");
    try {
      recordingStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      const candidates = [
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm",
        "video/mp4",
      ];
      const requestedType = candidates.find((type) => MediaRecorder.isTypeSupported(type));
      recorder = requestedType
        ? new MediaRecorder(recordingStream, { mimeType: requestedType })
        : new MediaRecorder(recordingStream);
      const contentType = normalizeMimeType(recorder.mimeType);
      if (!EXTENSION_BY_MIME.has(contentType)) {
        throw new Error("This browser's recording format is not supported by the vault. You can upload an MP4, MOV, WebM, OGV, or OGG file instead.");
      }
      recordingCancelled = false;
      recordingChunks = [];
      recorderPreview.srcObject = recordingStream;
      recorderPreview.hidden = false;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) recordingChunks.push(event.data);
      };
      recorder.onerror = (event) => {
        setStatus(recorderStatus, cameraErrorMessage(event.error), true);
      };
      recorder.onstop = () => {
        const completedRecorder = recorder;
        recorder = null;
        stopRecordingTimer();
        closeRecordingTracks();
        if (recordingCancelled) {
          recordingChunks = [];
          $("#vault-recorder-start").disabled = false;
          return;
        }
        const recordedType = normalizeMimeType(completedRecorder?.mimeType || recordingChunks[0]?.type);
        const extension = EXTENSION_BY_MIME.get(recordedType);
        if (!extension || recordingChunks.length === 0) {
          setStatus(recorderStatus, "No compatible video data was recorded. Try again or upload a video file.", true);
          $("#vault-recorder-start").disabled = false;
          return;
        }
        const blob = new Blob(recordingChunks, { type: recordedType });
        const filename = `motivation-${new Date().toISOString().replace(/[:.]/g, "-")}.${extension}`;
        const file = new File([blob], filename, { type: recordedType });
        recordingChunks = [];
        recorderDialog.close();
        window.setTimeout(() => showUploadDialog(file, "future_self"), 0);
      };
      recorder.start(1000);
      recordingStartedAt = Date.now();
      setStatus(recorderStatus, "Recording… stop whenever you have what you need.");
      $("#vault-recorder-start").hidden = true;
      $("#vault-recorder-stop").hidden = false;
      recordingTimer = window.setInterval(() => {
        $("#vault-recorder-timer").textContent = formatRecordingTime(Date.now() - recordingStartedAt);
      }, 1000);
    } catch (error) {
      closeRecordingTracks();
      recorder = null;
      $("#vault-recorder-start").disabled = false;
      setStatus(recorderStatus, cameraErrorMessage(error), true);
    }
  }

  gallery.addEventListener("click", (event) => { void handleGalleryAction(event); });
  $("#vault-add-video").addEventListener("click", openFilePicker);
  $("#vault-file-input").addEventListener("change", (event) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file) showUploadDialog(file);
  });
  $("#vault-filter-form").addEventListener("submit", (event) => event.preventDefault());
  $("#vault-search").addEventListener("input", renderGallery);
  $("#vault-category-filter").addEventListener("change", renderGallery);
  $("#vault-favorites-only").addEventListener("change", renderGallery);
  $("#vault-encouragement-button").addEventListener("click", () => { void playEncouragement(); });
  $("#vault-featured-play").addEventListener("click", () => { void playFeatured(); });
  metadataForm.addEventListener("submit", (event) => { void handleMetadataSubmit(event); });
  $("#vault-upload-cancel").addEventListener("click", () => uploadDialog.close());
  $("#vault-upload-close").addEventListener("click", () => uploadDialog.close());
  uploadDialog.addEventListener("close", () => {
    pendingFile = null;
    editingVideo = null;
    metadataForm.reset();
    setStatus(uploadStatus, "");
    uploadProgress.hidden = true;
    uploadProgress.removeAttribute("value");
  });
  $("#vault-record-video").addEventListener("click", () => {
    setStatus(recorderStatus, "");
    $("#vault-recorder-timer").textContent = "";
    $("#vault-recorder-start").disabled = false;
    $("#vault-recorder-start").hidden = false;
    $("#vault-recorder-stop").hidden = true;
    recorderDialog.showModal();
  });
  $("#vault-recorder-start").addEventListener("click", () => { void startRecording(); });
  $("#vault-recorder-stop").addEventListener("click", () => {
    if (recorder?.state === "recording") recorder.stop();
  });
  $("#vault-recorder-cancel").addEventListener("click", cancelRecording);
  $("#vault-recorder-close").addEventListener("click", cancelRecording);
  recorderDialog.addEventListener("cancel", (event) => {
    if (recorder?.state === "recording") {
      event.preventDefault();
      cancelRecording();
    }
  });
  recorderDialog.addEventListener("close", () => {
    closeRecordingTracks();
    clearRecorderPreview();
  });
  $("#vault-player-close").addEventListener("click", () => playerDialog.close());
  playerDialog.addEventListener("close", () => {
    playerVideo.pause();
    playerVideo.removeAttribute("src");
    playerVideo.load();
    setStatus(playerStatus, "");
  });
  $("#vault-player-replay").addEventListener("click", () => {
    playerVideo.currentTime = 0;
    void playerVideo.play().then(() => setStatus(playerStatus, ""))
      .catch(() => setStatus(playerStatus, "Your recording is ready. Press Play whenever you're ready."));
  });
  playerVideo.addEventListener("error", () => {
    if (playerDialog.open) setStatus(playerStatus, "This recording could not play in your browser. Try another supported video format.", true);
  });
  window.addEventListener("hashchange", () => {
    if (window.location.hash === "#motivation-vault") void loadVideos();
  });

  updateRecorderSupport();
  if (window.location.hash === "#motivation-vault") void loadVideos();
})();
