import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { API, useAuth } from "@/App";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  BookOpen, ChevronRight, User, LogOut, Home,
  Trophy, Clock, CheckCircle2, PlayCircle
} from "lucide-react";

export const DashboardPage = () => {
  const { user, token, logout } = useAuth();
  const [lessons, setLessons] = useState([]);
  const [progress, setProgress] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [lessonsRes, progressRes] = await Promise.all([
          axios.get(`${API}/lessons`),
          axios.get(`${API}/progress`, {
            headers: { Authorization: `Bearer ${token}` }
          })
        ]);
        setLessons(lessonsRes.data);
        setProgress(progressRes.data);
      } catch (error) {
        console.error("Erro ao carregar dados:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [token]);

  const getProgressForLesson = (lessonId) => {
    return progress.find(p => p.lesson_id === lessonId);
  };

  const completedLessons = progress.filter(p => p.completed).length;
  const totalLessons = lessons.length;

  return (
    <div className="min-h-screen paper-texture">
      {/* Header */}
      <header className="glass-card border-b border-border/40 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3" data-testid="logo-link">
            <BookOpen className="h-8 w-8 text-primary" />
            <span className="font-serif text-2xl font-bold text-primary tracking-tight">
              Web Aula
            </span>
          </Link>
          
          <nav className="flex items-center gap-4">
            <Link to="/">
              <Button variant="ghost" className="gap-2" data-testid="home-btn">
                <Home className="h-4 w-4" />
                <span className="hidden sm:inline">Início</span>
              </Button>
            </Link>
            <Button
              variant="outline"
              onClick={logout}
              className="gap-2"
              data-testid="logout-btn"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {/* Welcome Section */}
        <section className="mb-12">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <User className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h1 className="font-serif text-3xl font-bold text-foreground" data-testid="welcome-message">
                Olá, {user?.name}!
              </h1>
              <p className="text-muted-foreground">
                Continue sua jornada de aprendizado
              </p>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="glass-card">
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <BookOpen className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{totalLessons}</p>
                    <p className="text-xs text-muted-foreground">Lições</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card className="glass-card">
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                    <Trophy className="h-5 w-5 text-secondary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{completedLessons}</p>
                    <p className="text-xs text-muted-foreground">Completadas</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card className="glass-card">
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
                    <Clock className="h-5 w-5 text-accent" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">
                      {progress.filter(p => !p.completed && p.current_step > 0).length}
                    </p>
                    <p className="text-xs text-muted-foreground">Em progresso</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card className="glass-card">
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                    <CheckCircle2 className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">
                      {totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0}%
                    </p>
                    <p className="text-xs text-muted-foreground">Progresso</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Lessons */}
        <section>
          <h2 className="font-serif text-2xl font-bold text-foreground mb-6">
            Suas Lições
          </h2>
          
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="py-6">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 bg-muted rounded-lg" />
                      <div className="flex-grow">
                        <div className="h-5 bg-muted rounded w-1/3 mb-2" />
                        <div className="h-4 bg-muted rounded w-2/3" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : lessons.length === 0 ? (
            <Card className="glass-card">
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">Nenhuma lição disponível.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {lessons.map((lesson) => {
                const lessonProgress = getProgressForLesson(lesson.id);
                const progressPercent = lessonProgress
                  ? lessonProgress.completed
                    ? 100
                    : (lessonProgress.current_step / lesson.total_questions) * 100
                  : 0;
                const isCompleted = lessonProgress?.completed;
                const isInProgress = lessonProgress && !lessonProgress.completed && lessonProgress.current_step > 0;

                return (
                  <Link to={`/lesson/${lesson.id}`} key={lesson.id} data-testid={`dashboard-lesson-${lesson.id}`}>
                    <Card className="glass-card hover:shadow-lg transition-all duration-300 hover:-translate-y-1 cursor-pointer group">
                      <CardContent className="py-6">
                        <div className="flex items-center gap-4">
                          {/* Cover Image */}
                          <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-muted">
                            {lesson.cover_image && (
                              <img
                                src={lesson.cover_image}
                                alt={lesson.title}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          
                          {/* Info */}
                          <div className="flex-grow min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="font-serif text-lg font-semibold text-primary truncate">
                                {lesson.title}
                              </h3>
                              {isCompleted && (
                                <CheckCircle2 className="h-5 w-5 text-secondary shrink-0" />
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground truncate mb-2">
                              {lesson.description}
                            </p>
                            <div className="flex items-center gap-4">
                              <Progress value={progressPercent} className="flex-grow h-2" />
                              <span className="text-xs text-muted-foreground shrink-0">
                                {lessonProgress?.current_step || 0}/{lesson.total_questions}
                              </span>
                            </div>
                          </div>
                          
                          {/* Action */}
                          <div className="shrink-0">
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                              {isCompleted ? (
                                <Trophy className="h-5 w-5 text-secondary" />
                              ) : isInProgress ? (
                                <PlayCircle className="h-5 w-5 text-primary" />
                              ) : (
                                <ChevronRight className="h-5 w-5 text-primary" />
                              )}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 py-8 px-6 mt-12 glass-card">
        <div className="max-w-6xl mx-auto text-center text-muted-foreground">
          <p>&copy; 2024 Web Aula. Estude com propósito.</p>
        </div>
      </footer>
    </div>
  );
};
