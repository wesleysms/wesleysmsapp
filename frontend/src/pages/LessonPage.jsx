import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import axios from "axios";
import { API, useAuth } from "@/App";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Clock, Users, Crown, Globe, Heart, Sun, Tent, Gift, Eye,
  ArrowLeft, ChevronRight, RotateCcw, Trophy, BookOpen
} from "lucide-react";

const iconMap = {
  Clock, Users, Crown, Globe, Heart, Sun, Tent, Gift, Eye
};

export const LessonPage = () => {
  const { lessonId } = useParams();
  const navigate = useNavigate();
  const { user, token } = useAuth();
  
  const [lesson, setLesson] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [state, setState] = useState("ask"); // 'ask' | 'revealed'
  const [stickers, setStickers] = useState([]);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    const fetchLesson = async () => {
      try {
        const response = await axios.get(`${API}/lessons/${lessonId}`);
        setLesson(response.data);
        
        // Load saved progress if user is logged in
        if (user && token) {
          try {
            const progressRes = await axios.get(`${API}/progress`, {
              headers: { Authorization: `Bearer ${token}` }
            });
            const savedProgress = progressRes.data.find(p => p.lesson_id === lessonId);
            if (savedProgress && !savedProgress.completed) {
              setCurrentIndex(savedProgress.current_step);
              // Rebuild stickers for steps already completed
              const revealedStickers = response.data.questions.slice(0, savedProgress.current_step);
              setStickers(revealedStickers.map(q => ({
                title: q.sticker_title,
                desc: q.sticker_desc,
                icon: q.icon,
                color: q.color
              })));
            }
          } catch (e) {
            // Progress load failed, start fresh
          }
        }
      } catch (error) {
        toast.error("Lição não encontrada");
        navigate("/");
      } finally {
        setLoading(false);
      }
    };
    fetchLesson();
  }, [lessonId, user, token, navigate]);

  const saveProgress = async (step, isCompleted = false) => {
    if (user && token) {
      try {
        await axios.post(`${API}/progress`, {
          lesson_id: lessonId,
          current_step: step,
          completed: isCompleted
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch (e) {
        console.error("Erro ao salvar progresso");
      }
    }
  };

  const handleReveal = () => {
    const currentQuestion = lesson.questions[currentIndex];
    
    // Add sticker
    setStickers(prev => [...prev, {
      title: currentQuestion.sticker_title,
      desc: currentQuestion.sticker_desc,
      icon: currentQuestion.icon,
      color: currentQuestion.color
    }]);
    
    setState("revealed");
  };

  const handleNext = () => {
    const nextIndex = currentIndex + 1;
    
    if (nextIndex < lesson.questions.length) {
      setCurrentIndex(nextIndex);
      setState("ask");
      saveProgress(nextIndex, false);
    } else {
      setCompleted(true);
      saveProgress(nextIndex, true);
    }
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setState("ask");
    setStickers([]);
    setCompleted(false);
    saveProgress(0, false);
  };

  if (loading) {
    return (
      <div className="min-h-screen paper-texture flex items-center justify-center">
        <div className="text-primary font-serif text-2xl animate-pulse">
          Carregando lição...
        </div>
      </div>
    );
  }

  if (!lesson) return null;

  const currentQuestion = lesson.questions[currentIndex];
  const progress = ((currentIndex + (state === "revealed" ? 1 : 0)) / lesson.questions.length) * 100;

  // Completion Screen
  if (completed) {
    return (
      <div className="min-h-screen paper-texture flex items-center justify-center p-6">
        <Card className="glass-card soft-shadow max-w-lg w-full text-center animate-scale-in">
          <CardHeader>
            <div className="flex justify-center mb-4">
              <div className="w-20 h-20 rounded-full bg-accent/20 flex items-center justify-center">
                <Trophy className="h-10 w-10 text-accent" />
              </div>
            </div>
            <CardTitle className="font-serif text-4xl text-primary">
              Parabéns!
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <p className="text-lg text-muted-foreground">
              Você completou a lição "{lesson.title}"
            </p>
            
            <div className="bg-muted/50 rounded-lg p-4 text-left space-y-2">
              {lesson.topics.map((topic, i) => (
                <p key={i} className="text-sm text-foreground">
                  {i + 1}. {topic}
                </p>
              ))}
            </div>

            {/* Collected Stickers */}
            <div>
              <h3 className="font-serif text-lg font-semibold mb-3 text-primary">
                Adesivos Coletados
              </h3>
              <div className="flex flex-wrap justify-center gap-2">
                {stickers.map((sticker, i) => {
                  const IconComponent = iconMap[sticker.icon] || BookOpen;
                  return (
                    <div
                      key={i}
                      className="w-12 h-12 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: `${sticker.color}20` }}
                      title={sticker.title}
                    >
                      <IconComponent className="h-6 w-6" style={{ color: sticker.color }} />
                    </div>
                  );
                })}
              </div>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-3 pt-4">
              <Button
                variant="outline"
                onClick={handleRestart}
                className="flex-1 gap-2"
                data-testid="restart-btn"
              >
                <RotateCcw className="h-4 w-4" />
                Reiniciar
              </Button>
              <Link to="/" className="flex-1">
                <Button className="w-full gap-2" data-testid="home-btn">
                  <ArrowLeft className="h-4 w-4" />
                  Início
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const IconComponent = iconMap[currentQuestion.icon] || BookOpen;

  return (
    <div className="min-h-screen paper-texture flex flex-col">
      {/* Header */}
      <header className="glass-card border-b border-border/40 sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <div className="flex items-center gap-4">
            <Link to="/" data-testid="back-btn">
              <Button variant="ghost" size="icon" className="shrink-0">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            
            <div
              className="font-serif text-sm font-semibold tracking-wide shrink-0"
              style={{ color: currentQuestion.color }}
              data-testid="topic-label"
            >
              {currentQuestion.topic}
            </div>
            
            <div className="flex-grow mx-2">
              <Progress value={progress} className="h-2" />
            </div>
            
            <div className="text-sm font-medium text-muted-foreground shrink-0" data-testid="step-counter">
              {currentIndex + 1}/{lesson.questions.length}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow flex flex-col items-center px-4 py-8">
        {/* Question Card */}
        <Card
          className="glass-card soft-shadow max-w-xl w-full mission-tape animate-float"
          data-testid="question-card"
        >
          <div
            className="h-1 rounded-t-lg"
            style={{ backgroundColor: currentQuestion.color }}
          />
          <CardHeader className="pt-8">
            <p
              className="text-xs uppercase tracking-widest font-medium mb-2"
              style={{ color: currentQuestion.color }}
              data-testid="question-context"
            >
              {currentQuestion.context}
            </p>
            <CardTitle className="font-serif text-xl leading-relaxed text-foreground" data-testid="question-text">
              {currentQuestion.question}
            </CardTitle>
          </CardHeader>
          
          {state === "revealed" && (
            <CardContent className="animate-fade-in" data-testid="answer-section">
              <div className="border-2 border-dashed border-accent/50 rounded-lg p-4 bg-accent/5">
                <p className="font-serif text-lg text-primary leading-relaxed" data-testid="answer-text">
                  {currentQuestion.answer}
                </p>
              </div>
            </CardContent>
          )}
        </Card>

        {/* Sticker Wall */}
        <div className="mt-8 w-full max-w-xl" data-testid="sticker-wall">
          <div className="flex flex-wrap justify-center gap-3">
            {stickers.map((sticker, i) => {
              const StickerIcon = iconMap[sticker.icon] || BookOpen;
              return (
                <div
                  key={i}
                  className="w-28 h-32 bg-white rounded-lg shadow-md flex flex-col items-center justify-center p-3 animate-sticker-pop"
                  style={{
                    borderBottom: `4px solid ${sticker.color}`,
                    animationDelay: `${i * 0.1}s`
                  }}
                  data-testid={`sticker-${i}`}
                >
                  <StickerIcon className="h-8 w-8 mb-2" style={{ color: sticker.color }} />
                  <h4
                    className="text-xs font-bold uppercase text-center"
                    style={{ color: sticker.color }}
                  >
                    {sticker.title}
                  </h4>
                  <p className="text-[10px] text-center text-muted-foreground mt-1 line-clamp-2">
                    {sticker.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </main>

      {/* Controls */}
      <div className="glass-card border-t border-border/40 sticky bottom-0 py-4 px-4">
        <div className="max-w-xl mx-auto">
          {state === "ask" ? (
            <Button
              onClick={handleReveal}
              className="w-full text-lg py-6 gap-2"
              data-testid="reveal-btn"
            >
              Ver Resposta
            </Button>
          ) : (
            <Button
              onClick={handleNext}
              className="w-full text-lg py-6 gap-2 bg-secondary hover:bg-secondary/90"
              data-testid="next-btn"
            >
              {currentIndex < lesson.questions.length - 1 ? (
                <>
                  Próximo
                  <ChevronRight className="h-5 w-5" />
                </>
              ) : (
                <>
                  Finalizar
                  <Trophy className="h-5 w-5" />
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
