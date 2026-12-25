import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  query,
  orderBy,
  where,
  writeBatch
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { db } from "./firebase.js";

export const getUserRef = (uid) => doc(db, "users", uid);
export const getProjectsRef = (uid) => collection(db, "users", uid, "projects");
export const getProjectRef = (uid, projectId) => doc(db, "users", uid, "projects", projectId);
export const getScenesRef = (uid, projectId) => collection(db, "users", uid, "projects", projectId, "scenes");

export async function getProject(uid, projectId) {
  const snap = await getDoc(getProjectRef(uid, projectId));
  return snap.exists() ? snap.data() : null;
}

export async function listProjects(uid) {
  const snap = await getDocs(query(getProjectsRef(uid), orderBy("updatedAt", "desc")));
  return snap.docs.map((item) => item.data());
}

export async function createProject(uid, details) {
  const projectRef = doc(getProjectsRef(uid));
  const now = serverTimestamp();
  const project = {
    projectId: projectRef.id,
    title: details.title.trim(),
    author: details.author.trim(),
    format: details.format,
    logline: details.logline?.trim() || "",
    pageSize: "LETTER",
    status: "Draft",
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now
  };
  await setDoc(projectRef, project);
  return project;
}

export async function updateProject(uid, projectId, changes) {
  await updateDoc(getProjectRef(uid, projectId), {
    ...changes,
    updatedAt: serverTimestamp()
  });
}

export async function deleteProject(uid, projectId) {
  const scenesSnap = await getDocs(getScenesRef(uid, projectId));
  let batch = writeBatch(db);
  let operations = 0;
  for (const sceneSnap of scenesSnap.docs) {
    const elementsRef = collection(db, "users", uid, "projects", projectId, "scenes", sceneSnap.id, "elements");
    const elementsSnap = await getDocs(elementsRef);
    for (const elementSnap of elementsSnap.docs) {
      batch.delete(elementSnap.ref);
      operations++;
      if (operations === 450) {
        await batch.commit();
        batch = writeBatch(db);
        operations = 0;
      }
    }
    batch.delete(sceneSnap.ref);
    operations++;
    if (operations === 450) {
      await batch.commit();
      batch = writeBatch(db);
      operations = 0;
    }
  }
  batch.delete(getProjectRef(uid, projectId));
  await batch.commit();
}

export async function listScenes(uid, projectId) {
  const snap = await getDocs(query(getScenesRef(uid, projectId), orderBy("order", "asc")));
  return snap.docs.map((item) => item.data());
}

export async function saveScene(uid, projectId, scene) {
  const { elements, ...sceneData } = scene;
  await setDoc(doc(getScenesRef(uid, projectId), scene.sceneId), {
    ...sceneData,
    updatedAt: serverTimestamp(),
    createdAt: scene.createdAt || serverTimestamp()
  });
}

export async function deleteScene(uid, projectId, sceneId) {
  const sceneRef = doc(getScenesRef(uid, projectId), sceneId);
  const elementsRef = collection(db, "users", uid, "projects", projectId, "scenes", sceneId, "elements");
  const elementsSnap = await getDocs(elementsRef);
  let batch = writeBatch(db);
  let operations = 0;
  for (const elementSnap of elementsSnap.docs) {
    batch.delete(elementSnap.ref);
    operations++;
    if (operations === 450) {
      await batch.commit();
      batch = writeBatch(db);
      operations = 0;
    }
  }
  batch.delete(sceneRef);
  await batch.commit();
}

export async function listElements(uid, projectId, sceneId) {
  const elementsRef = collection(db, "users", uid, "projects", projectId, "scenes", sceneId, "elements");
  const snap = await getDocs(query(elementsRef, orderBy("order", "asc")));
  return snap.docs.map((item) => item.data());
}

export async function saveElement(uid, projectId, sceneId, element) {
  const elementRef = doc(db, "users", uid, "projects", projectId, "scenes", sceneId, "elements", element.elementId);
  await setDoc(elementRef, {
    ...element,
    updatedAt: serverTimestamp(),
    createdAt: element.createdAt || serverTimestamp()
  });
}

export async function deleteElement(uid, projectId, sceneId, elementId) {
  const elementRef = doc(db, "users", uid, "projects", projectId, "scenes", sceneId, "elements", elementId);
  await deleteDoc(elementRef);
}

export async function saveAllElements(uid, projectId, sceneId, elements) {
  for (let start = 0; start < elements.length; start += 450) {
    const batch = writeBatch(db);
    elements.slice(start, start + 450).forEach((element) => {
      const elementRef = doc(db, "users", uid, "projects", projectId, "scenes", sceneId, "elements", element.elementId);
      batch.set(elementRef, {
        ...element,
        updatedAt: serverTimestamp(),
        createdAt: element.createdAt || serverTimestamp()
      });
    });
    await batch.commit();
  }
  if (!elements.length) {
    const batch = writeBatch(db);
    await batch.commit();
  }
}
